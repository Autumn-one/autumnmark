import { themePlugin } from '@shared/themePlugin'

export type CoverTheme = string
const layout = (id?: string) => themePlugin(id)?.options.cover
export const hasCovers = (base: string): boolean => !!layout(base)
export const slots = [1, 2, 3, 4, 5]
export const availableSlots = (base: string) => layout(base)?.slots.map((_, i) => i + 1) ?? slots

export const coverHeading = 'h1:is(.mu-atx-heading,.mu-setext-heading):not(:has(.mu-inline-image,.mu-embedded-image,.mu-embedded-video,video))'
export const coverSelector = `.mu-container > ${coverHeading}`

export interface CoverPlan {
  order: number[]
  pins: Record<string, number>
  windOnly?: boolean
  lightPaper?: boolean
}

export function readPlan(value: string | null, base?: CoverTheme): CoverPlan {
  const available = base ? availableSlots(base) : slots
  const plan: CoverPlan = { order: layout(base)?.all ? available : available.slice(0, slots.length), pins: {} }
  if (!value) return plan
  try {
    const data = JSON.parse(value)
    if (layout(base)?.paper && data?.lightPaper === true) plan.lightPaper = true
    if (layout(base)?.wind && data?.windOnly === true) plan.windOnly = true
    if (Array.isArray(data?.order) && data.order.length > 0 && data.order.length <= available.length &&
      data.order.every((slot: number) => available.includes(slot))) {
      plan.order = [...new Set<number>(data.order)]
    }
    if (data?.pins && typeof data.pins === 'object') {
      plan.pins = Object.fromEntries(Object.entries(data.pins).filter(
        ([key, slot]) => key.startsWith('[') && typeof slot === 'number' && available.includes(slot)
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

export function coverLettering(base: string) {
  return layout(base)?.lettering
}

export function titleLayoutRules(base: string, headings: readonly { title: string }[]): string {
  const rules = layout(base)
  if (!rules) return ''
  return headings.map(({ title }, i) => {
    const index = String(i + 1)
    const match = rules.matches?.find(item => item.name === title)
    if (match) return match.rule.replaceAll(':nth-child(1 of ', ':nth-child(' + index + ' of ')
    if (rules.fit) {
      const units = Array.from(title).reduce((sum, char) => sum + (/^[ -~]$/.test(char) ? 0.55 : 1), 0)
      if (units <= 3) return ''
      const size = Math.max(4.2, 31 / units).toFixed(2)
      return coverSelector + ':nth-child(' + index + ' of ' + coverHeading + '){--am-title-size:clamp(16px,' + size + 'cqi,74px)}'
    }
    const css = rules.vertical && /^\p{Script=Han}{4}$/u.test(title) ? rules.vertical :
      rules.limit && title.length >= rules.limit ? rules.long : ''
    return css?.replaceAll(':nth-child(1 of ', ':nth-child(' + index + ' of ') ?? ''
  }).join('\n')
}

export function coverRules(plan: CoverPlan, headings: readonly { key: string }[], base?: CoverTheme, offset = 0): string {
  const cover = layout(base)
  if (!cover) return ''
  const { order, pins } = plan
  const rule = (slot: number, position: string) => cover.slots[slot - 1]?.item.replaceAll(':nth-child(1n+1 of ', ':nth-child(' + position + ' of ') ?? ''
  const slotAt = (index: number) => order[(offset + index) % order.length]
  const rules = order.map((_, index) => rule(slotAt(index), order.length + 'n+' + (index + 1)))
  const first = (headings[0] && pins[headings[0].key]) || slotAt(0)
  rules.push(cover.slots[first - 1]?.first ?? '')
  if (cover.paper && plan.lightPaper) rules.push(cover.paper)
  headings.forEach(({ key }, index) => {
    const pin = pins[key]
    if (pin) rules.push(rule(pin, String(index + 1)))
    const slot = cover.slots[(pin || slotAt(index)) - 1]
    if (slot?.after) rules.push(slot.after.replaceAll(':nth-child(1 of ', ':nth-child(' + (index + 1) + ' of '))
  })
  return rules.join('\n')
}

export function chapterSlot(host: HTMLElement): number {
  const top = host.getBoundingClientRect().top + 48
  const headings = host.querySelectorAll(coverSelector)
  let current = headings[0]
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top > top) break
    current = heading
  }
  return current ? Number(getComputedStyle(current).getPropertyValue('--am-slot')) || 1 : 1
}

const drafts = new Map<string, string>()

export function planKey(theme: string, id: string, path?: string | null): string {
  const windows = typeof window !== 'undefined' && window.electron?.process?.platform === 'win32'
  const location = windows && path ? path.replaceAll('/', '\\').toLowerCase() : path
  return JSON.stringify(['am.covers.1', theme, location || null, path ? null : id])
}

let legacyPlans: Map<string, string> | undefined
if (typeof window !== 'undefined' && window.electron?.process?.platform === 'win32') {
  window.addEventListener('storage', event => {
    if (!event.key || event.key.startsWith('["am.covers.1",')) legacyPlans = undefined
  })
}

function legacyKey(key: string): string | undefined {
  if (window.electron?.process?.platform !== 'win32' || !key.endsWith(',null]')) return
  if (legacyPlans) return legacyPlans.get(key)
  const plans = new Map<string, string>()
  for (let index = 0; index < localStorage.length; index++) {
    const item = localStorage.key(index)
    if (!item || !item.startsWith('["am.covers.1",')) continue
    try {
      const [, theme, path] = JSON.parse(item)
      if (typeof path !== 'string') continue
      const normalized = planKey(theme, '', path)
      if (normalized !== item && !plans.has(normalized)) plans.set(normalized, item)
    } catch {
      continue
    }
  }
  legacyPlans = plans
  return plans.get(key)
}

export function loadPlan(key: string, base: CoverTheme): CoverPlan {
  try {
    const value = drafts.get(key) ?? localStorage.getItem(key)
    if (value != null) return readPlan(value, base)
    const previous = legacyKey(key)
    return readPlan(previous ? localStorage.getItem(previous) : null, base)
  } catch {
    return readPlan(drafts.get(key) ?? null, base)
  }
}

export function savePlan(key: string, plan: CoverPlan, saved: boolean): void {
  const value = JSON.stringify(plan)
  if (saved) {
    try {
      const previous = localStorage.getItem(key) === null ? legacyKey(key) : undefined
      localStorage.setItem(key, value)
      if (previous) {
        localStorage.removeItem(previous)
        legacyPlans = undefined
      }
      drafts.delete(key)
      return
    } catch {
      // Storage restrictions should not prevent a change in the open editor.
    }
  }
  drafts.set(key, value)
}

export function coverBounds(element: Element, box = element.getBoundingClientRect()): DOMRect {
  const frame = getComputedStyle(element, '::before')
  if (!frame.getPropertyValue('--am-height')) return box
  const [left, top, width, height] = [frame.left, frame.top, frame.width, frame.height].map(parseFloat)
  if (![left, top, width, height].every(Number.isFinite)) return box
  return new DOMRect(box.x + left, box.y + top, width, height)
}
