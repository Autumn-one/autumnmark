import type { Scene } from '@/themeExperience/registry'

// Percent coordinates in the uncropped artwork. The original (slot 1) already has its own scene.
type Accent = [x: number, y: number, color: string, effect: Scene['effect']]
const accents = {
  hinata: [[25, 50, '#b8a3e7', 'ripple'], [27, 71, '#da773a', 'leaf'], [28, 77, '#54caff', 'wake'], [16, 84, '#f2ba6a', 'lights']],
  jujutsu: [[21, 52, '#ff6d70', 'flash'], [24, 56, '#76d6bd', 'shadow'], [20, 50, '#ffaf72', 'nail'], [20, 50, '#ff5367', 'slash']],
  kimimaro: [[90, 82, '#cd4439', 'petal'], [32, 44, '#d6e8d0', 'leaf'], [34, 35, '#ab89c9', 'petal'], [83, 21, '#f09552', 'gold']],
  'valley-reunion': [[20, 20, '#aeecff', 'moon'], [20, 42, '#ffab52', 'leaf'], [85, 77, '#ff9943', 'ripple'], [86, 50, '#c696ff', 'lights']],
  'valley-scar': [[70, 80, '#96dbed', 'cascade'], [58, 89, '#ff8144', 'embers'], [87, 77, '#7ddfff', 'lightning'], [71, 55, '#ffd695', 'rain']],
  'valley-rift': [[49, 82, '#91ddd7', 'ripple'], [55, 14, '#ffc064', 'gold'], [31, 24, '#ffd271', 'leaf'], [83, 17, '#ffa050', 'petal']],
  'shonan-summer': [[84, 20, '#ffe199', 'gold'], [69, 74, '#ffb575', 'leaf'], [56, 52, '#c3faff', 'wake'], [75, 52, '#ffe186', 'petal']],
  'august-story': [[77, 49, '#fffac4', 'leaf'], [76, 53, '#bcffae', 'pixels'], [81, 45, '#9cffff', 'wake'], [65, 73, '#ffaf53', 'stars']],
  'merry-voyage': [[46, 66, '#ffdd84', 'wake'], [56, 49, '#ffcc64', 'gold'], [87, 33, '#a4ffff', 'stars'], [90, 51, '#ffb35f', 'wake']],
  'xianni-teng': [[69, 30, '#fc4a4a', 'seal'], [80, 40, '#90ef74', 'stars'], [85, 37, '#d4c1ff', 'orbit'], [76, 50, '#ff9f47', 'leaf']],
  'xianni-heaven': [[67, 31, '#fff1b9', 'gold'], [72, 43, '#fff6b8', 'orbit'], [67, 56, '#ffbf53', 'seal'], [78, 62, '#ffda59', 'gold']],
  'xianni-moon': [[61, 50, '#71dbff', 'stars'], [80, 19, '#d589ff', 'galaxy'], [58, 39, '#a8e8ff', 'petal'], [74, 54, '#85deff', 'orbit']]
} as const satisfies Record<string, readonly [Accent, Accent, Accent, Accent]>

export type CoverTheme = keyof typeof accents
export const hasCovers = (base: string): base is CoverTheme => Object.hasOwn(accents, base)
export const slots = [1, 2, 3, 4, 5]
export const coverHeading = 'h1:is(.mu-atx-heading,.mu-setext-heading):not(:has(.mu-inline-image,.mu-embedded-image,.mu-embedded-video,video))'
export const coverSelector = `.mu-container > ${coverHeading}`

// Previews disallow external images and styled exports must work offline. Only load the active set.
const art = import.meta.glob<string>('./art/*.webp', { query: '?inline', import: 'default' })

export async function coverImages(base: CoverTheme): Promise<string> {
  const images = await Promise.all(slots.slice(1).map(async slot => {
    const src = await art[`./art/${base}-${slot}.webp`]()
    const [x, y, color] = accents[base][slot - 2]
    return `--am-art-${slot}:url("${src}");--am-light-${slot}:${x}% ${y}%;--am-color-${slot}:${color}`
  }))
  return `:root{--am-art-1:var(--cover-art);${images.join(';')}}`
}

export function coverScene(id: string, element: Element, scene: Scene): Scene {
  if (!hasCovers(id)) return scene
  const index = Number(getComputedStyle(element).getPropertyValue('--am-slot')) - 2
  const accent = accents[id][index]
  return accent ? { ...scene, effect: accent[3], primary: accent[2] } : scene
}

export interface CoverPlan {
  order: number[]
  pins: Record<string, number>
}

export function readPlan(value: string | null): CoverPlan {
  const plan: CoverPlan = { order: [...slots], pins: {} }
  if (!value) return plan
  try {
    const data = JSON.parse(value)
    if (Array.isArray(data?.order) && data.order.length > 0 && data.order.length <= slots.length &&
      data.order.every((slot: number) => slots.includes(slot))) {
      plan.order = [...new Set<number>(data.order)]
    }
    if (data?.pins && typeof data.pins === 'object') {
      plan.pins = Object.fromEntries(Object.entries(data.pins).filter(
        ([key, slot]) => key.startsWith('[') && typeof slot === 'number' && slots.includes(slot)
      )) as Record<string, number>
    }
  } catch {
    return plan
  }
  return plan
}

export function touchesHeading(record: MutationRecord): boolean {
  const parent = record.target instanceof Element ? record.target : record.target.parentElement
  if (parent?.closest('h1')) return true
  if (record.type === 'characterData') return false
  return [...record.addedNodes, ...record.removedNodes].some(node =>
    node instanceof Element && (node.matches('h1') || node.querySelector('h1')))
}

export function headingsIn(host: Element) {
  const counts = new Map<string, number>()
  return Array.from(host.querySelectorAll<HTMLElement>(coverSelector), element => {
    const raw = (element.querySelector(':scope > .mu-content') ?? element).textContent
    const title = (element.classList.contains('mu-atx-heading') ? raw.replace(/^#\s+/, '') : raw).trim()
    const count = counts.get(title) ?? 0
    counts.set(title, count + 1)
    return { element, title, key: JSON.stringify([title, count]) }
  })
}

// Muya keeps a heading's element during inline edits. After reopening, the title and its
// occurrence among identical titles identify the heading without changing the Markdown.
export function movedPins(previous: ReturnType<typeof headingsIn>, next: ReturnType<typeof headingsIn>,
  pins: CoverPlan['pins']): CoverPlan['pins'] | undefined {
  const pinned = new Map(previous.filter(item => pins[item.key]).map(item => [item.element, item.key]))
  const moved = next.flatMap(item => {
    const old = pinned.get(item.element)
    return old && old !== item.key ? [{ old, key: item.key }] : []
  })
  if (!moved.length) return
  const result = { ...pins }
  for (const { old } of moved) delete result[old]
  for (const { old, key } of moved) result[key] = pins[old]
  return result
}

// The ordinal always includes pinned headings. Pinning chapter two must not rotate chapter three.
export function coverRules(plan: CoverPlan, headings: readonly { key: string }[], base?: CoverTheme): string {
  const rule = (position: string, slot: number) => `${coverSelector}:nth-child(${position} of ${coverHeading}){
    --am-slot:${slot};
    ${base === 'jujutsu' ? `--jjk-seal:var(--jjk-seal-${slot});--jjk-name:var(--jjk-name-${slot});--jjk-caption:var(--jjk-caption-${slot});` : ''}
    --am-picture:var(--am-art-${slot},var(--cover-art));
    --am-light:var(--am-light-${slot},center);
    --am-color:var(--am-color-${slot},transparent);
    --am-frame-name:${slot === 1 ? '--am-original' : 'none'};
    --am-glow:${slot === 1 ? 'none' : 'am-cover-glow'};
  }`
  const rules = plan.order.map((slot, index) => rule(`${plan.order.length}n+${index + 1}`, slot))
  headings.forEach(({ key }, index) => {
    const pin = plan.pins[key]
    if (pin) rules.push(rule(String(index + 1), pin))
    if (base === 'jujutsu') {
      // Equal specificity in document order lets the nearest preceding H1 own the quote.
      const slot = pin ?? plan.order[index % plan.order.length]
      rules.push(`${coverSelector}:nth-child(${index + 1} of ${coverHeading}) ~ :is(.mu-block-quote,h2,h3) {
        --jjk-chapter:${slot};--jjk-art:var(--jjk-quote-${slot});--jjk-tone:var(--am-color-${slot},var(--themeColor));
      }`)
    }
  })
  return rules.join('\n')
}

const drafts = new Map<string, string>()

export function planKey(theme: string, id: string, path?: string | null): string {
  return JSON.stringify(['am.covers.1', theme, path || null, path ? null : id])
}

export function loadPlan(key: string): CoverPlan {
  try {
    return readPlan(drafts.get(key) ?? localStorage.getItem(key))
  } catch {
    return readPlan(drafts.get(key) ?? null)
  }
}

export function savePlan(key: string, plan: CoverPlan, saved: boolean): void {
  const value = JSON.stringify(plan)
  if (saved) {
    try {
      localStorage.setItem(key, value)
      drafts.delete(key)
      return
    } catch {
      // Storage restrictions should not prevent a change in the open editor.
    }
  }
  drafts.set(key, value)
}

export function coverBounds(element: Element): DOMRect {
  const box = element.getBoundingClientRect()
  const frame = getComputedStyle(element, '::before')
  if (!frame.getPropertyValue('--am-height')) return box
  const [left, top, width, height] = [frame.left, frame.top, frame.width, frame.height].map(parseFloat)
  if (![left, top, width, height].every(Number.isFinite)) return box
  return new DOMRect(box.x + left, box.y + top, width, height)
}
