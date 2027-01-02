import katex from 'katex'
import 'katex/contrib/mhchem'
import { getKatexExportCss } from '@muyajs/core'
import type { PptxFormula, PptxThemeId } from '@shared/types/pptxExport'
import type { PptxMathToken } from '@shared/pptxMarkdown'
import { svgToPngDataUrl } from './pptxImages'

const foreground: Record<PptxThemeId, string> = {
  light: '#0f172a', dark: '#f8fafc', academic: '#1c1917', ocean: '#0c4a6e'
}

const scripts = {
  sup: ['0123456789+−=()in', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿ'],
  sub: ['0123456789+−=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ']
}

// Tables and titles need a plain-text equivalent even when a formula has its own picture in the body.
export function linearMath(root: Element): { text: string; simple: boolean } {
  let simple = true
  let complete = true
  function script(value: string, kind: 'sup' | 'sub') {
    const [from, to] = scripts[kind]
    if ([...value].every(c => from.includes(c))) return [...value].map(c => to[from.indexOf(c)]).join('')
    simple = false
    return (kind === 'sup' ? '^' : '_') + '(' + value + ')'
  }
  function read(node: Element): string {
    const variant = node.getAttribute('mathvariant')
    const styled = (variant && variant !== 'normal' && variant !== 'italic') ||
      node.hasAttribute('mathcolor') || node.hasAttribute('mathbackground') || node.hasAttribute('style')
    const operatorLimits = /^(msub|msup|msubsup)$/.test(node.localName) && node.firstElementChild?.localName === 'mo'
    if (styled || operatorLimits) simple = false
    const parts = Array.from(node.children, read)
    switch (node.localName) {
      case 'mi':
      case 'mn':
      case 'mo':
      case 'mtext':
        return node.textContent ?? ''
      case 'mspace':
        return ' '
      case 'mrow':
      case 'mstyle':
        return parts.join('')
      case 'msup':
        return parts[0] + script(parts[1], 'sup')
      case 'msub':
        return parts[0] + script(parts[1], 'sub')
      case 'msubsup':
        return parts[0] + script(parts[1], 'sub') + script(parts[2], 'sup')
      case 'mfrac':
        simple = false
        return '(' + parts[0] + ')/(' + parts[1] + ')'
      case 'msqrt':
        simple = false
        return '√(' + parts.join('') + ')'
      default:
        simple = false
        complete = false
        return ''
    }
  }
  const text = read(root)
  return { text: complete ? text : '', simple }
}

const fontSize = 32

async function formulaPicture(content: HTMLElement, css: string, theme: PptxThemeId) {
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden'
  const shadow = host.attachShadow({ mode: 'closed' })
  const style = document.createElement('style')
  style.textContent = css + '\n.katex-display{margin:0}.katex{white-space:nowrap}'
  content.prepend(style)
  content.style.cssText = 'display:inline-block;width:max-content;white-space:nowrap;padding:8px 12px;' +
    'font-size:' + fontSize + 'px;line-height:1.2;color:' + foreground[theme]
  shadow.append(content)
  document.body.append(host)
  try {
    // Trigger layout before fonts.ready so it includes the faces used by this formula.
    content.getBoundingClientRect()
    await document.fonts.ready
    const bounds = content.getBoundingClientRect()
    const width = Math.ceil(bounds.width)
    const height = Math.ceil(bounds.height)
    if (!width || !height) throw new Error('Empty formula')
    const body = new XMLSerializer().serializeToString(content)
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '">' +
      '<foreignObject width="100%" height="100%">' + body + '</foreignObject></svg>'
    const image = await svgToPngDataUrl(svg, width, height)
    return { ...image, heightInches: height / fontSize * 18 / 72 }
  } finally {
    host.remove()
  }
}

export async function preparePptxMath(formulas: Map<string, PptxMathToken>, theme: PptxThemeId) {
  const results: Record<string, PptxFormula> = {}
  let css: string | undefined
  for (const [key, { text, display }] of formulas) {
    try {
      const content = document.createElement('div')
      katex.render(text, content, {
        displayMode: display, throwOnError: true, trust: false, maxSize: 50, output: 'htmlAndMathml'
      })
      const root = content.querySelector('semantics')?.firstElementChild
      const linear = root ? linearMath(root) : undefined
      if (!display && linear?.simple && linear.text) {
        results[key] = { text: linear.text }
        continue
      }
      content.querySelector('.katex-mathml')?.remove()
      if (!css) css = await getKatexExportCss()
      const image = await formulaPicture(content, css, theme)
      results[key] = { text: linear?.text || text, image }
    } catch {
      // Preserve the TeX in the editable fallback if KaTeX or the browser rejects this formula.
    }
  }
  return results
}
