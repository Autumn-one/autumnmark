import { isAnimeTheme } from '@shared/themeExperience'
import lightPaper from '../assets/themes/tempest-paper.css?raw'
import type { Scene } from '@/themeExperience/registry'

// Percent coordinates in the uncropped artwork. The original (slot 1) already has its own scene.
type Accent = [x: number, y: number, color: string, effect?: Scene['effect']]
const accents = {
  haku: [[66, 43, '#efd4a0'], [72, 50, '#a4f0ff'], [45, 58, '#a7deff'], [77, 26, '#ffdcac'], [88, 56, '#9ee4fa']],
  fujihana: [[59, 35, '#ff9b61', 'embers'], [61, 62, '#ffd579', 'lightning'], [60, 46, '#d2aaf7', 'butterfly'], [71, 48, '#efb6cd', 'petal']],
  tempest: [[43, 25, '#ff795b'], [43, 67, '#80e5e0']],
  eren: [[60, 58, '#9fd9e9'], [42, 36, '#f0af72'], [76, 74, '#a8d6f4'], [78, 45, '#eaba84']],
  dorothy: [[36, 36, '#ff9abe'], [77, 71, '#ffcb85'], [64, 84, '#98ccff'], [81, 27, '#ffe8bd']],
  'mar-heaven': [[69, 47, '#ffcc68'], [67, 66, '#59d8ff'], [73, 21, '#ff3652'], [73, 50, '#a2e9ff']],
  parasyte: [[66, 39, '#93ece2'], [65, 89, '#ffd089'], [63, 72, '#ff754a'], [58, 59, '#ffd794']],
  shisui: [[68, 64, '#8edcc4'], [88, 33, '#70ffdb'], [67, 57, '#ff8e40'], [54, 43, '#81ff8f']],
  'six-paths': [[50, 42, '#df9dff']],
  youji: [[68, 43, '#ff887c'], [57, 59, '#e5d4ff']],
  madara: [[75, 44, '#ff3423'], [68, 68, '#ff8542']],
  'code-geass': [[72, 45, '#f43e68'], [73, 33, '#c194fa'], [74, 37, '#fec480'], [77, 63, '#f75578']],
  bleach: [[70, 49, '#ed4434'], [80, 70, '#ed3922'], [68, 32, '#f785ab'], [72, 65, '#ffe4d2']],
  inuyasha: [[65, 16, '#fffdb7'], [71, 51, '#ff9aef'], [66, 29, '#ffe780'], [82, 61, '#ffd098']],
  'attack-on-titan': [[77, 19, '#ffd080'], [70, 57, '#ff6d24'], [70, 66, '#ffd68a'], [70, 29, '#fff8b5']],
  shanks: [[35, 76, '#ff8648']],
  bijuu: [
    [59, 45, '#f2ba69'], [54, 56, '#61c8ff'], [63, 49, '#69d8d1'], [59, 30, '#ff7550'],
    [56, 40, '#d9e4ff'], [56, 46, '#d9afff'], [54, 50, '#c4df74'], [59, 42, '#ff9189']
  ],
  'gear-fourth': [[64, 22, '#ffcb74'], [78, 50, '#ff9d68'], [73, 22, '#c0a9fc'], [55, 58, '#ffa535']],
  'moon-lions': [[72, 54, '#cebaff'], [87, 52, '#67dfff']],
  hinata: [[25, 50, '#b8a3e7'], [27, 71, '#da773a'], [28, 77, '#54caff'], [16, 84, '#f2ba6a']],
  jujutsu: [[21, 52, '#ff6d70', 'flash'], [24, 56, '#76d6bd', 'shadow'], [20, 50, '#ffaf72', 'nail'], [20, 50, '#ff5367', 'slash']],
  berserk: [[72, 32, '#ff4827'], [70, 65, '#efa963']],
  'huang-tiandi': [[75, 39, '#60d4ff'], [63, 68, '#ffcf83']],
  'willow-god': [[27, 72, '#ffda88'], [90, 17, '#c5f7a2']],
  'shi-yi': [[69, 46, '#f5ba51'], [70, 53, '#67ffe1']],
  'double-pupils': [[68, 60, '#7de4cc'], [71, 73, '#f0b376'], [68, 43, '#cfb6ff'], [60, 26, '#ffc487']],
  'twin-shi': [[63, 45, '#efad63'], [49, 32, '#72f9ff']],
  'sand-bone': [[48, 48, '#e4a641'], [32, 64, '#ffdfa0'], [23, 32, '#e17135'], [21, 37, '#d23f26']],
  kimimaro: [[90, 82, '#cd4439'], [32, 44, '#d6e8d0'], [34, 35, '#ab89c9'], [83, 21, '#f09552']],
  'valley-reunion': [[20, 20, '#aeecff'], [20, 42, '#ffab52'], [85, 77, '#ff9943'], [86, 50, '#c696ff']],
  'valley-scar': [[70, 80, '#96dbed', 'cascade'], [58, 89, '#ff8144', 'embers'], [87, 77, '#7ddfff', 'lightning'], [71, 55, '#ffd695', 'rain']],
  'valley-rift': [[49, 82, '#91ddd7'], [55, 14, '#ffc064'], [31, 24, '#ffd271'], [83, 17, '#ffa050']],
  'marineford-embers': [[74, 68, '#f5d599'], [51, 72, '#a9e4ff'], [67, 64, '#ffc75b'], [58, 77, '#ffdfab']],
  'huo-linger': [[70, 61, '#ff9a5c'], [58, 14, '#ffd7ad']],
  'seven-gods': [
    [57, 38, '#ffdaa0'], [73, 70, '#ff8429'], [81, 56, '#ffc283'], [65, 34, '#95ef8e'],
    [53, 48, '#ff9649'], [86, 34, '#fb9d57'], [58, 49, '#a7e786']
  ],
  monv: [[45, 28, '#ffb4d6'], [47, 45, '#85e5e8'], [57, 55, '#ff98b5'], [54, 39, '#ff955a']],
  'rain-bells': [[69, 35, '#e53848'], [76, 24, '#d74c58'], [87, 45, '#d5c3ed'], [58, 78, '#b4c4d7']],
  'namek-awakening': [[76, 85, '#ffd143'], [67, 25, '#ff70c9'], [69, 16, '#b5f3ff'], [70, 55, '#ff9943']],
  'kikyo-starlight': [[80, 33, '#bbe7e3'], [83, 18, '#e6adff'], [54, 48, '#ffe793'], [76, 68, '#b4f7ed']],
  'tianya-dance': [[50, 12, '#d6f7ff'], [49, 83, '#55c7ff'], [81, 31, '#d8eeff'], [47, 69, '#ffcbbf']],
  'shonan-summer': [[84, 20, '#ffe199'], [69, 74, '#ffb575'], [56, 52, '#c3faff'], [75, 52, '#ffe186']],
  'august-story': [[77, 49, '#fffac4'], [76, 53, '#bcffae'], [81, 45, '#9cffff'], [65, 73, '#ffaf53']],
  'merry-voyage': [[46, 66, '#ffdd84'], [56, 49, '#ffcc64'], [87, 33, '#a4ffff'], [90, 51, '#ffb35f']],
  'xianni-danxin': [[90, 44, '#8ce9d3'], [74, 84, '#ffd883'], [73, 51, '#ff634b'], [57, 43, '#ff6952']],
  'xianni-teng': [[69, 30, '#fc4a4a'], [80, 40, '#90ef74'], [85, 37, '#d4c1ff'], [76, 50, '#ff9f47']],
  'xianni-heaven': [[67, 31, '#fff1b9'], [72, 43, '#fff6b8'], [67, 56, '#ffbf53'], [78, 62, '#ffda59']],
  'xianni-moon': [[61, 50, '#71dbff'], [80, 19, '#d589ff'], [58, 39, '#a8e8ff'], [74, 54, '#85deff']]
} as const satisfies Record<string, readonly [Accent, ...Accent[]]>

export type CoverTheme = keyof typeof accents
export const hasCovers = (base: string): base is CoverTheme => Object.hasOwn(accents, base)
export const slots = [1, 2, 3, 4, 5]

// Extra illustrations are opt-in, leaving the default five-chapter rotation intact.
export function availableSlots(base: CoverTheme) {
  return [1, ...accents[base].map((_, index) => index + 2)]
}

export const coverHeading = 'h1:is(.mu-atx-heading,.mu-setext-heading):not(:has(.mu-inline-image,.mu-embedded-image,.mu-embedded-video,video))'
export const coverSelector = `.mu-container > ${coverHeading}`

export function coverImages(base: CoverTheme, media: Record<string, string>, singleCover = false): string {
  const images = ['--am-art-1:var(--cover-art)']
  if (base === 'shanks' && media['shanks/title.webp'] && media['shanks/kamusari.webp']) {
    images.push('--shanks-lettering:transparent')
  }
  for (const slot of singleCover ? [1] : availableSlots(base)) {
    const path = 'themeCovers/art/' + base + '-' + slot
    const panorama = media[path + '-wide.webp']
    if (panorama) images.push(`--am-wide-${slot}:url("${panorama}")`)
    const src = media[path + '.webp']
    if (slot === 1 || !src) continue
    const [x, y, color] = accents[base][slot - 2]
    images.push(`--am-art-${slot}:url("${src}");--am-light-${slot}:${x}% ${y}%;--am-color-${slot}:${color}`)
  }
  return `:root{${images.join(';')}}`
}

export function coverScene(id: string, element: Element, scene: Scene): Scene {
  if (!hasCovers(id)) return scene
  return slotScene(id, Number(getComputedStyle(element).getPropertyValue('--am-slot')), scene)
}

export function slotScene(id: CoverTheme, slot: number, scene: Scene): Scene {
  const accent: Readonly<Accent> | undefined = accents[id][slot - 2]
  return accent ? { ...scene, effect: accent[3] ?? scene.effect, primary: accent[2], slot } : scene
}

export interface CoverPlan {
  order: number[]
  pins: Record<string, number>
  windOnly?: boolean
  lightPaper?: boolean
}

export function readPlan(value: string | null, base?: CoverTheme): CoverPlan {
  const available = base ? availableSlots(base) : slots
  const plan: CoverPlan = { order: base === 'bijuu' ? available : available.slice(0, slots.length), pins: {} }
  if (!value) return plan
  try {
    const data = JSON.parse(value)
    if (base === 'tempest' && data?.lightPaper === true) plan.lightPaper = true
    if (base === 'haku' && data?.windOnly === true) plan.windOnly = true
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

export function coverLettering(base: string): string | undefined {
  if (base === 'shanks') return '红发香克斯'
  if (base === 'moon-lions') return '月下双狮'
  if (base === 'madara') return '宇智波斑'
  if (base === 'huang-tiandi') return '荒天帝'
}

// Keep presentation out of the editable DOM and never interpolate the document's text into stylesheets.
export function titleLayoutRules(base: string, headings: readonly { title: string }[]): string {
  if (base === 'shanks') {
    return headings.map(({ title }, i) => {
      const heading = coverSelector + ':nth-child(' + (i + 1) + ' of ' + coverHeading + ')'
      const ink = title === coverLettering(base) ? 'title' : title === '神避' ? 'kamusari' : undefined
      if (!ink) return title.length > 7 ? heading + '{--am-title-size:clamp(16px,4cqi,44px)}' : ''
      return heading + ':not(.mu-active) > .mu-content{' +
        'background:var(--shanks-' + ink + ') center / contain no-repeat;mix-blend-mode:screen;' +
        '-webkit-text-fill-color:var(--shanks-lettering,currentColor);text-shadow:none;white-space:nowrap;transform:rotate(-4deg)}'
    }).join('\n')
  }
  if (base === 'double-pupils' || base === 'bijuu' || base === 'gear-fourth') {
    return headings.map(({ title }, index) => {
      if (base === 'gear-fourth') {
        // Reveal printed lettering only when both the H1 and the currently pinned illustration agree.
        const slot = ['四档', '大猿王枪', '坦克人', '蛇人', '王蛇'].indexOf(title) + 1
        if (slot) return `${coverSelector}:nth-child(${index + 1} of ${coverHeading}):not(.mu-active){--gear-mask-${slot}:none;--gear-ink-${slot}:transparent}`
      }
      const units = Array.from(title).reduce((sum, char) => sum + (/^[ -~]$/.test(char) ? 0.55 : 1), 0)
      if (units <= 3) return ''
      const size = Math.max(4.2, 31 / units).toFixed(2)
      return `${coverSelector}:nth-child(${index + 1} of ${coverHeading}){--am-title-size:clamp(16px,${size}cqi,74px)}`
    }).join('\n')
  }
  if (base === 'shisui' || base === 'moon-lions' || base === 'haku' || base === 'eren' || base === 'berserk' || base === 'twin-shi' || base === 'shi-yi' || base === 'huo-linger' || base === 'huang-tiandi' || base === 'willow-god' || base === 'xianni-danxin' || base === 'sand-bone' || base === 'dorothy' || base === 'mar-heaven' || base === 'tempest' || base === 'parasyte' || base === 'madara' || base === 'six-paths' || base === 'code-geass' || isAnimeTheme(base)) {
    const limit = base === 'huang-tiandi' || base === 'willow-god' ? 3 : base === 'xianni-danxin' ? 4 : 10
    const longTitles = headings.flatMap(({ title }, i) => title.length > limit
      ? [coverSelector + ':nth-child(' + (i + 1) + ' of ' + coverHeading + ')'] : [])
    const size = longTitles.length ? longTitles.join(',') + '{--am-title-size:clamp(16px, 4.6cqi, 34px)}' : ''
    const name = coverLettering(base)
    if (!name) return size
    const lettering = headings.flatMap(({ title }, i) => title === name
      ? [coverSelector + ':nth-child(' + (i + 1) + ' of ' + coverHeading + '):not(.mu-active) > .mu-content'] : [])
    if (!lettering.length) return size
    const ink = base === 'huang-tiandi' ? 'huang' : base
    return size + lettering.join(',') + `{
      width: ${base === 'moon-lions' ? '28cqi' : 'min(34cqi, 325px)'};
      ${base === 'huang-tiandi' ? 'white-space: nowrap;' : ''}
      line-height: 1.45;
      background: var(--${ink}-title) center / contain no-repeat;
      mix-blend-mode: screen;
      -webkit-text-fill-color: transparent;
      text-shadow: none;
      transform: rotate(-4deg);
    }`
  }
  if (base !== 'seven-gods') return ''
  const positions = headings.flatMap(({ title }, i) =>
    /^\p{Script=Han}{4}$/u.test(title) ? [`${coverSelector}:nth-child(${i + 1} of ${coverHeading})`] : [])
  return positions.length ? positions.join(',') + '{--am-short-title:vertical-rl}' : ''
}

// The ordinal always includes pinned headings. Pinning chapter two must not rotate chapter three.
export function coverRules(plan: CoverPlan, headings: readonly { key: string }[], base?: CoverTheme): string {
  const rule = (position: string, slot: number) => `${coverSelector}:nth-child(${position} of ${coverHeading}){
    --am-slot:${slot};
    ${base === 'six-paths' ? slot === 2 ? '--paths-poster:1;--paths-align:center;' : '--paths-poster:0;--paths-align:start;' : ''}
    ${base === 'shanks' ? slot === 2 ? '--shanks-shade:#100708e3;--shanks-measure:32cqi;' : '--shanks-shade:transparent;--shanks-measure:46cqi;' : ''}
    ${base === 'bijuu' ? "--bijuu-seal:'" + '九一二三四五六七八'[slot - 1] + "尾';--bijuu-ink:var(--am-color-" + slot + ",var(--themeColor));" : ''}
    ${base === 'gear-fourth' ? `--gear-cut:var(--gear-cut-${slot});--gear-mask:var(--gear-mask-${slot},var(--gear-fade));--gear-ink:var(--gear-ink-${slot},var(--h1Color));` : ''}
    ${base === 'moon-lions' ? '--lions-edge:var(--lions-edge-' + slot + ');' : ''}
    ${base === 'jujutsu' ? `--jjk-seal:var(--jjk-seal-${slot});--jjk-name:var(--jjk-name-${slot});--jjk-caption:var(--jjk-caption-${slot});` : ''}
    --am-caption:var(--cover-caption-${slot},var(--cover-caption));
    --am-picture:var(--am-art-${slot},var(--cover-art));
    --am-panorama:var(--am-wide-${slot},none);
    --am-light:var(--am-light-${slot},center);
    --am-color:var(--am-color-${slot},transparent);
    ${base === 'fujihana' ? `--am-label:var(--am-label-${slot});` : ''}
    --am-frame-name:${slot === 1 ? '--am-original' : 'none'};
    --am-glow:${slot === 1 || base === 'gear-fourth' || base === 'shisui' || base === 'monv' || base === 'haku' || base === 'eren' || base === 'berserk' || base === 'twin-shi' || base === 'shi-yi' || base === 'huo-linger' || base === 'double-pupils' || base === 'huang-tiandi' || base === 'willow-god' || base === 'xianni-danxin' || base === 'sand-bone' || base === 'dorothy' || base === 'mar-heaven' || base === 'tempest' || base === 'parasyte' || base === 'madara' || base === 'six-paths' || base === 'code-geass' ? 'none' : 'am-cover-glow'};
  }`
  const rules = plan.order.map((slot, index) => rule(`${plan.order.length}n+${index + 1}`, slot))
  if (base === 'bijuu') rules.push(`.mu-container{--bijuu-first:${plan.order[0]}}`)
  if (base === 'monv') {
    const first = headings[0]
    const slot = (first && plan.pins[first.key]) || plan.order[0]
    if (slot === 2) rules.push('.mu-container{--monv-accent:#ffb4d6;--monv-wash:#ff92cd18;--monv-ink:#ffe1cf}')
  }
  if (base === 'tempest' && plan.lightPaper) rules.push(lightPaper)
  headings.forEach(({ key }, index) => {
    const pin = plan.pins[key]
    if (pin) rules.push(rule(String(index + 1), pin))
    if (base === 'shanks') {
      const chapter = pin ?? plan.order[index % plan.order.length]
      rules.push(coverSelector + ':nth-child(' + (index + 1) + ' of ' + coverHeading +
        ') ~ .mu-block-quote{--shanks-quote:var(--shanks-quote-' + chapter + ')}')
    } else if (base === 'bijuu') {
      const chapter = pin ?? plan.order[index % plan.order.length]
      rules.push(`${coverSelector}:nth-child(${index + 1} of ${coverHeading}) ~ :is(h2, h3, p, .mu-block-quote) {
        --bijuu-ink:var(--am-color-${chapter},var(--themeColor));
      }`)
    } else if (base === 'jujutsu') {
      // Equal specificity in document order lets the nearest preceding H1 own the quote.
      const slot = pin ?? plan.order[index % plan.order.length]
      rules.push(`${coverSelector}:nth-child(${index + 1} of ${coverHeading}) ~ :is(.mu-block-quote,h2,h3) {
        --jjk-chapter:${slot};--jjk-art:var(--jjk-quote-${slot});--jjk-tone:var(--am-color-${slot},var(--themeColor));
      }`)
    } else if (base === 'double-pupils') {
      const chapter = pin ?? plan.order[index % plan.order.length]
      rules.push(`${coverSelector}:nth-child(${index + 1} of ${coverHeading}) ~ :is(h3, p, .mu-block-quote) {
        --chapter-ink:var(--am-color-${chapter},var(--themeColor));
      }`)
    } else if (base === 'fujihana') {
      const chapter = pin ?? plan.order[index % plan.order.length]
      rules.push(`${coverSelector}:nth-child(${index + 1} of ${coverHeading}) ~ :is(h2, h3, h4, p, ul, ol, blockquote, .mu-block-quote){
        --chapter-slot:${chapter};
        --chapter-ink:var(--am-color-${chapter},var(--themeColor));
        --chapter-picture:var(--am-art-${chapter},var(--cover-art));
        --chapter-mark:var(--am-mark-${chapter});
      }`)
    }
  })
  return rules.join('\n')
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

export function coverBounds(element: Element): DOMRect {
  const box = element.getBoundingClientRect()
  const frame = getComputedStyle(element, '::before')
  if (!frame.getPropertyValue('--am-height')) return box
  const [left, top, width, height] = [frame.left, frame.top, frame.width, frame.height].map(parseFloat)
  if (![left, top, width, height].every(Number.isFinite)) return box
  return new DOMRect(box.x + left, box.y + top, width, height)
}
