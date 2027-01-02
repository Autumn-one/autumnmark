import { featuredPack } from './util/featuredPacks'
import { themePlugin } from '@shared/themePlugin'
import { decodeInlineDrawing, Muya } from '@muyajs/core'
import '@muyajs/core/assets/styles/index.css'
import './assets/styles/index.css'
import CodeMirror from './codeMirror'
import ridgeMap from '../../../static/theme-preview/ridge-map.png?inline'
import ridgeActors from '../../../static/theme-preview/ridge-actors.svg?inline'
import autumnRidgeMap from '../../../static/theme-preview/autumn-ridge-map.svg?inline'
import observatoryActors from '../../../static/theme-preview/observatory-actors.svg?inline'
import './assets/themes/codemirror/one-dark.css'
import { setThemeSheet } from './util/builtinTheme'
import { experienceId } from '@shared/themeExperience'
import { attachInteraction } from './themeInteraction'
import { attachThemeMotion } from './themeMotion'
import { localThemeCss } from '@shared/themeOverrides'
import { isDarkThemeId } from 'common/theme'
import { themeAppearance } from './util/glass'
import { isLocalTheme, themeBases } from '@shared/localTheme'
import { isSkillThemeProbe, type SkillWindowResponse } from '@shared/autumnmarkSkill'
import { measureTheme } from './services/autumnmarkSkill'
import { inspectSelectors } from './prefComponents/theme/selectorRules'
import { preparePreviewTarget } from './prefComponents/theme/previewTarget'
import { availableSlots, coverRules, hasCovers, headingsIn, titleLayoutRules } from './themeCovers/library'
import { deferThemeDevUpdates } from './prefComponents/theme/devUpdates'

if (import.meta.hot) import.meta.hot.dispose(deferThemeDevUpdates(import.meta.hot))

const chrome = document.createElement('style')
chrome.textContent = `
html, body { height: auto; min-height: 100%; overflow: auto; }
html body { position: static; width: auto; margin: 0; color: var(--editorColor); background: var(--editorBgColor) !important; }
#sidebar { position: static; width: fit-content; margin: 12px clamp(16px, 5vw, 34px) 0 auto; padding: 2px 7px; border-radius: 4px; font-size: 11px; background: var(--sideBarBgColor); color: var(--sideBarTextColor); }
main { position: relative; isolation: isolate; padding: 4px clamp(10px, 3vw, 22px) 12px; }
main .theme-motion-scene .am-air {
  position: fixed;
  --am-col: min(78%, 680px);
}
main .theme-motion-scene .am-air.am-gentle { opacity: 0.62; }
main .theme-motion-scene .am-air.am-gentle > :nth-child(2n) { display: none; }
body.catalog-preview main .theme-motion-scene .am-air { left: var(--sidebar-width); top: 28px; }
.mu-editor { min-height: 0; }
.mu-container { padding-inline: clamp(22px, 5vw, 40px); padding-block-end: 48px; }
body.picker-preview #sidebar { display: none; }
body.picker-preview main { padding: 16px 0; }
body:is(.picker-preview, .catalog-preview) .mu-container > pre.mu-frontmatter:first-child {
  margin: 0;
  padding: 3px 8px;
  font-size: 12px;
}
@media (max-height: 360px) {
  body.catalog-preview .mu-container > pre.mu-frontmatter:first-child + h1 {
    margin-block: 8px;
    padding-block: 16px;
    font-size: 24px;
  }
  body.catalog-preview .mu-container > pre.mu-frontmatter:first-child + h1 + :is(blockquote, p) {
    margin-block-start: 8px;
    font-size: 14px;
  }
}
body.picker-preview .mu-container { padding-inline: clamp(38px, 8vw, 64px) clamp(14px, 6vw, 48px); }
body.picker-preview main.compact-covers .mu-container > h1:is(.mu-atx-heading, .mu-setext-heading) {
  --am-height: min(210px, var(--cover-height, min(100cqi / 3, 15.4cqi + 73px)));
}
body.picker-preview.heading-gallery .mu-container { padding-inline: clamp(14px, 6vw, 48px); }
body.heading-gallery .sample-level { display: none; }
body.picker-preview .mu-container:has(> h6:nth-child(6)) > :is(h1,h2,h3,h4,h5,h6):nth-child(-n+6) {
  margin-block: 8px !important;
}
.sample-level {
  position: absolute;
  top: anchor(center, -100px);
  left: anchor(left, -100px);
  transform: translate(calc(-100% - 11px), -50%);
  font: 12px/1 monospace;
  color: var(--editorColor);
  opacity: .65;
  user-select: none;
  pointer-events: none;
}
.source-code { padding: 10px; min-height: 100vh; }
body.catalog-preview {
  --sidebar-width: max(96px, 20vw);
  display: grid;
  grid-template: auto 1fr / var(--sidebar-width) minmax(0, 1fr);
}
body.catalog-preview #preview-tab {
  grid-column: 1 / -1; padding: 6px 12px; font-size: 12px; color: var(--sideBarColor);
  background: var(--sideBarBgColor); border-bottom: 1px solid var(--editorColor10);
}
body.catalog-preview #sidebar {
  position: sticky; top: 0; align-self: start; box-sizing: border-box; height: calc(100vh - 28px);
  grid-row: 2; width: auto; margin: 0; border-radius: 0; padding: 9px 7px;
  color: var(--sideBarColor); border-inline-end: 1px solid var(--editorColor10); overflow-wrap: anywhere;
}
#preview-sidebar-file {
  display: block; margin-top: 6px; padding: 5px; border-radius: 4px;
  background: var(--itemBgColor); color: var(--sideBarTitleColor);
}
body.catalog-preview :is(main, .source-code) { grid-area: 2 / 2; min-width: 0; min-height: 0; }
body.catalog-preview .mu-container { max-width: 680px; margin-inline: auto; padding-inline: clamp(9px, 3vw, 22px); padding-block-end: 20px; }
@media (max-width: 490px) {
  body.catalog-preview { --sidebar-width: 19vw; }
  body.catalog-preview #sidebar { padding-inline: 3px; font-size: 10px; }
  body.catalog-preview #preview-sidebar-file { padding-inline: 2px; }
}
[hidden] { display: none !important; }
`
const sheet = document.createElement('style')
const titleSheet = document.createElement('style')
document.head.append(chrome, sheet, titleSheet)
const sidebarLabel = document.getElementById('preview-sidebar-label')
const filenameLabels = document.querySelectorAll<HTMLElement>('#preview-tab, #preview-sidebar-file')
const illustrations = import.meta.glob<string>('../../../static/theme-preview/featured/*.{svg,png}', {
  query: '?inline',
  import: 'default'
})
// Both panes in a comparison show the candidate's document, even when their themes differ.
// Use the scene name to load its offline export without starting Excalidraw in the iframe.
function sampleIllustration(src: string): string | undefined {
  if (src.startsWith('./featured/')) return src.slice(2)
  const drawing = decodeInlineDrawing(src)
  if (!drawing) return
  try {
    const { appState } = JSON.parse(drawing)
    if (typeof appState?.name === 'string') return `featured/${appState.name}.png`
  } catch {
    return
  }
}

const muya = new Muya(document.querySelector<HTMLElement>('#editor')!, {
  markdown: '',
  readOnly: true,
  hideQuickInsertHint: true,
  resolveImagePreview: src => {
    if (src === './ridge-map.png') return { key: src, load: async() => ridgeMap }
    if (src === './ridge-actors.svg') return { key: src, load: async() => ridgeActors }
    if (src === './autumn-ridge-map.svg') return { key: src, load: async() => autumnRidgeMap }
    if (src === './observatory-actors.svg') return { key: src, load: async() => observatoryActors }
    const illustration = sampleIllustration(src)
    if (!illustration) return
    const path = '../../../static/theme-preview/' + illustration
    if (Object.hasOwn(illustrations, path)) return { key: src, load: illustrations[path] }
    const match = /^featured\/([a-z0-9-]+)\.(svg|png)$/.exec(illustration)
    if (match && themePlugin(match[1])) {
      return { key: src, load: async() => (await featuredPack(match[1])).media['preview.' + match[2]] }
    }
  }
})
muya.init({ focus: false })
let cm: ReturnType<typeof CodeMirror.fromTextArea> | undefined
let lastSourceMarkdown: string | null = null
let lastMarkdown: string | null = null
let samplePosition: { markdown: string | null; top: number } | undefined
let motion: ReturnType<typeof attachThemeMotion>
let actions: ReturnType<typeof attachInteraction>
let motionKey = ''
let motionTimer: number | undefined
let active: boolean | 'hidden' = true
let demo = false
let inspectClicks = false
const post = (data: object): void => parent.postMessage(data, '*')
let inspectedElement: Element | null = null
let draftCss = ''
const selectionAttributes = new MutationObserver(reportSelectors)

function syncActivity(): void {
  actions?.setActive(active === 'hidden' || inspectClicks ? 'hidden' : active)
  motion?.setActive(active)
}

// Keep the level labels outside Muya's document. Illustrated themes use both heading pseudo-elements.
function addHeadingLabels(): void {
  for (let level = 1; level <= 6; level++) {
    const anchor = `--sample-h${level}`
    const names = level === 1 ? anchor + ', --am-title' : anchor
    chrome.sheet?.insertRule(`body.picker-preview .mu-container > h${level}:first-of-type { anchor-name: ${names}; }`)
    const label = document.createElement('span')
    label.className = 'sample-level'
    label.setAttribute('aria-hidden', 'true')
    label.style.setProperty('position-anchor', anchor)
    label.textContent = 'H' + level
    document.body.append(label)
  }
}

function reportSelectors(): void {
  if (!inspectedElement?.isConnected) {
    selectionAttributes.disconnect()
    inspectedElement = null
  }
  const choices = inspectedElement ? inspectSelectors(inspectedElement, draftCss) : []
  post({ type: 'theme-preview-selectors', choices, css: draftCss })
}
window.addEventListener('autumnmark-inspected-element', event => {
  const element: unknown = (event as CustomEvent).detail
  selectionAttributes.disconnect()
  inspectedElement = element instanceof Element && element.ownerDocument === document ? element : null
  if (inspectedElement) selectionAttributes.observe(inspectedElement, { attributes: true, attributeFilter: ['class', 'id'] })
  if (inspectClicks) reportSelectors()
})
window.addEventListener('message', event => {
  const data = event.data
  if (event.source !== parent) return
  if (data?.type === 'theme-preview-active') {
    active = data.hidden ? 'hidden' : data.active === true
    syncActivity()
    return
  }
  if (data?.type === 'theme-preview-measure') {
    const port = event.ports[0]
    if (!port || !isSkillThemeProbe(data.probe)) return
    let result: SkillWindowResponse
    try {
      if (lastMarkdown === null) throw new Error('theme-preview-unavailable')
      result = { ok: true, value: measureTheme(document, data.probe) }
    } catch (error) {
      result = { ok: false, error: error instanceof Error ? error.message : 'theme-preview-unavailable' }
    }
    port.postMessage(result)
    port.close()
    return
  }
  if (data?.type === 'theme-preview-inspector') {
    inspectClicks = data.open === true
    actions?.setActive(!inspectClicks)
    if (inspectClicks) reportSelectors()
    else {
      inspectedElement = null
      selectionAttributes.disconnect()
    }
    return
  }
  if (data?.type !== 'theme-preview' ||
    typeof data.markdown !== 'string' || typeof data.sidebar !== 'string') return
  const picker = data.picker === true
  const local = isLocalTheme(data.theme) ? data.theme : undefined
  let base = local?.base
  if (typeof data.theme === 'string' && themeBases.includes(data.theme)) base = data.theme
  // A saved theme may now require a download. The picker waits for this frame before sending the next choice.
  if (!base && picker) base = isDarkThemeId(data.theme) ? 'dark' : 'light'
  if (!base) return
  const gallery = picker && data.gallery === true
  if (gallery && !samplePosition) {
    samplePosition = { markdown: lastMarkdown, top: window.scrollY }
  }
  document.body.classList.toggle('heading-gallery', gallery)
  if (picker && !document.querySelector('.sample-level')) addHeadingLabels()
  document.body.classList.toggle('picker-preview', picker)
  const { dark, base: palette, css: glassCss } = themeAppearance(local?.id ?? base, data.glassColors)
  document.body.classList.toggle('dark', dark)
  const filename = typeof data.filename === 'string' ? data.filename : ''
  document.body.classList.toggle('catalog-preview', !!filename)
  document.getElementById('sidebar')?.classList.toggle('theme-sidebar', !!filename)
  if (sidebarLabel) sidebarLabel.textContent = data.sidebar
  for (const label of filenameLabels) {
    label.textContent = filename
    label.hidden = !filename
  }
  const nextDemo = data.demo === true
  const contentChanged = lastMarkdown !== data.markdown || nextDemo !== demo
  const mermaidTheme = dark ? 'dark' : 'default'
  const vegaTheme = dark ? 'dark' : 'latimes'
  if (nextDemo !== demo || picker !== !!muya.options.deferOffscreenPreviews) {
    muya.setOptions({
      deferOffscreenPreviews: picker,
      scrollViewport: picker ? document.documentElement : undefined,
      footnote: nextDemo,
      githubAlerts: nextDemo,
      highlightSyntax: nextDemo,
      inlineDiff: nextDemo,
      fancyLists: nextDemo,
      multilineBlockquote: nextDemo,
      texMathGfm: nextDemo,
      texMathSingleBackslash: nextDemo,
      texMathDoubleBackslash: nextDemo,
      mermaidTheme,
      vegaTheme
    }, !contentChanged)
  } else if (muya.options.mermaidTheme !== mermaidTheme || muya.options.vegaTheme !== vegaTheme) {
    muya.setOptions({ mermaidTheme, vegaTheme }, !contentChanged)
  }
  if (contentChanged) {
    muya.setContent(data.markdown)
    lastMarkdown = data.markdown
    demo = nextDemo
  }
  const main = document.querySelector('main')
  const source = document.querySelector<HTMLElement>('.source-code')
  if (!main || !source) return
  const headings = hasCovers(base) ? headingsIn(main) : []
  const plates = !!themePlugin(base)?.options.illustratedSample && nextDemo && !local
  const builtinSample = picker && !gallery && !local
  main.classList.toggle('compact-covers', builtinSample && hasCovers(base) && !themePlugin(base)?.options.cover?.fullWidth)
  main.dataset.sampleTheme = builtinSample ? base : ''
  main.classList.toggle('illustrated-sample', plates)
  setThemeSheet(sheet, palette, glassCss || localThemeCss(local), picker && !local && !plates && headings.length === 1)
  // The document cycle skips optional illustrations, even when the sample has enough headings.
  const rotation = gallery && hasCovers(base) ? coverRules({ order: availableSlots(base), pins: {} }, headings, base) : ''
  const titles = rotation + titleLayoutRules(base, headings)
  if (titleSheet.textContent !== titles) titleSheet.textContent = titles
  main.hidden = data.source
  source.hidden = !data.source
  if (contentChanged && (picker || filename)) {
    const top = !gallery && samplePosition && samplePosition.markdown === data.markdown ? samplePosition.top : 0
    window.scrollTo(0, top)
    if (!gallery) samplePosition = undefined
  }
  const showBackground = picker || !!filename
  const nextMotionKey = data.motion && !data.source && !data.captureTarget
    ? JSON.stringify([base, local?.catalog?.id, local?.experience, data.motion, data.interaction, showBackground]) : ''
  active = data.active !== false
  if (motionKey !== nextMotionKey) {
    window.clearTimeout(motionTimer)
    actions?.dispose()
    actions = undefined
    motion?.dispose()
    motion = undefined
    motionKey = nextMotionKey
    const attach = () => {
      if (data.interaction) {
        actions = attachInteraction(main, experienceId(local ?? base), data.interaction,
          cue => post({ type: 'theme-preview-cue', cue }), data.motion.themeMotionReduce, false)
      }
      motion = attachThemeMotion(main, base, data.motion, undefined, showBackground, local?.catalog?.id)
      syncActivity()
    }
    if (nextMotionKey) {
      if (picker) motionTimer = window.setTimeout(attach, 100)
      else attach()
    }
  } else {
    syncActivity()
  }
  if (data.source) {
    if (!cm) {
      const textarea = source.querySelector('textarea')
      if (!textarea) return
      cm = CodeMirror.fromTextArea(textarea, { readOnly: 'nocursor', lineWrapping: true, mode: 'markdown' })
    }
    if (lastSourceMarkdown !== data.markdown) {
      cm.setValue(data.markdown)
      lastSourceMarkdown = data.markdown
    }
    cm.setOption('theme', base === 'one-dark' ? 'one-dark' : dark ? 'railscasts' : 'default')
    cm.refresh()
  }
  const css = local?.css ?? ''
  const changed = css !== draftCss || (inspectedElement && !inspectedElement.isConnected)
  draftCss = css
  if (changed && inspectClicks) reportSelectors()
  const paintPort = event.ports[0]
  if (paintPort && data.captureTarget) void preparePreviewTarget(data.captureTarget, paintPort)
  const { revision } = data
  if (typeof revision === 'number') {
    requestAnimationFrame(() => post({ type: 'theme-preview-rendered', revision }))
  }
})
document.addEventListener('click', event => {
  if (inspectClicks && event.button === 0 && event.detail > 0) {
    event.preventDefault()
    event.stopImmediatePropagation()
    post({ type: 'theme-preview-point', x: event.clientX, y: event.clientY })
    return
  }
  const link = event.target instanceof Element ? event.target.closest('a, .mu-link[href]') : null
  if (!link) return
  event.preventDefault()
  const href = link.getAttribute('href')
  if (!demo || !href?.startsWith('#') || href.length === 1) return
  const name = CSS.escape(href.slice(1))
  // Muya strips name and id from inline HTML but preserves the original tag in data-raw.
  const target = document.querySelector(`.mu-container :is(a[name="${name}"], [id="${name}"], a[data-raw='<a name="${name}"></a>'])`)
  if (target) target.scrollIntoView({ block: 'start' })
  else if (href === '#trail') document.querySelector('.mu-table')?.scrollIntoView({ block: 'start' })
}, true)
document.addEventListener('keydown', event => {
  if (document.body.classList.contains('picker-preview') && event.key === 'Escape' && !event.isComposing) {
    event.preventDefault()
    post({ type: 'theme-preview-dismiss' })
    return
  }
  if (!document.body.classList.contains('catalog-preview') || event.isComposing) return
  const onControl = event.target instanceof Element && event.target.closest('button, summary')
  const space = event.key === ' ' && !onControl && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
  if (event.key === 'Escape' || space) {
    event.preventDefault()
    event.stopPropagation()
    post({ type: 'theme-preview-dismiss' })
  }
}, true)
post({ type: 'theme-preview-ready' })
