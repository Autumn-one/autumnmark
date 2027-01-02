import { borders, tabs } from './borders'
import { accent, dot, fill, line } from './drawing'
import { stationery } from './paper'
import type { Ornament } from './types'
import styles from './ornaments.css?raw'
import feedback from './feedback.css?raw'

const rails: Record<Ornament['rule'], string> = {
  ink: fill('M0 6L44 3 63 5 100 4 100 5Z') + line('M2 3L34 2M36 7L78 6', accent, 0.6),
  crease: line('M0 5H100M62 8H92', 'currentColor', 0.9),
  dash: '<path d="M0 5H100" stroke="currentColor" stroke-dasharray="6 4"/>',
  twin: line('M0 3H100M0 7H100', 'currentColor', 0.9),
  wave: line('M0 4Q12.5 1 25 4T50 4T75 4T100 4M0 7H100', 'currentColor', 0.85),
  ticks: line('M0 5H100M20 1V9M50 2V8M80 1V9'),
  orbit: line('M0 5Q25 0 50 5T100 5') + dot(72, 7, 1.9),
  split: line('M0 6H43L49 1M51 9L57 4H100'),
  stars: line('M0 5H100', 'currentColor', 0.7) + dot(21, 5) + dot(83, 5, 2) + dot(67, 1, 0.8)
}

const shifts: Record<Ornament['motion'], string> = {
  sway: 'rotate(8deg)',
  fly: 'translate(5px,-2px) rotate(-4deg)',
  drift: 'translate(5px,2px) rotate(6deg)',
  ripple: 'scale(1.12,1.22)',
  focus: 'translateX(-3px) scaleX(.93)',
  turn: 'rotate(22deg)',
  open: 'scale(1.12,1.04)',
  sink: 'translateY(2px)',
  appear: 'scale(1.04)',
  tick: 'rotate(30deg)'
}

function illustration(
  art: Pick<Ornament, 'ink' | 'accent' | 'paper'>,
  body: string,
  width: number,
  height: number,
  centered = true
) {
  const origin = centered ? `${-width / 2} ${-height / 2}` : '0 0'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${origin} ${width} ${height}" color="${art.ink}" style="--accent:${art.accent};--paper:${art.paper}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

const cuts: Partial<Record<Ornament['tab'], string>> = {
  blade: 'polygon(0 0,calc(100% - 12px) 0,100% 12px,100% 100%,0 100%)',
  facet: 'polygon(8px 0,calc(100% - 8px) 0,100% 8px,100% 100%,0 100%,0 8px)',
  step: 'polygon(0 9px,5px 9px,5px 4px,10px 4px,10px 0,calc(100% - 10px) 0,calc(100% - 10px) 4px,calc(100% - 5px) 4px,calc(100% - 5px) 9px,100% 9px,100% 100%,0 100%)',
  ticket:
    'polygon(0 0,100% 0,100% 40%,calc(100% - 4px) 50%,100% 60%,100% 100%,0 100%,0 60%,4px 50%,0 40%)'
}

const cachedOrnamentCss = new Map<string, string>()

export function ornamentCss(id: string): string {
  const cached = cachedOrnamentCss.get(id)
  if (cached !== undefined) return cached
  if (!Object.hasOwn(stationery, id)) return ''
  const art = stationery[id]()
  const image = (draw: string, width = 24, height = 24) => illustration(art, draw, width, height)
  const motif = borders[art.border]
  const stamp = art.tab === 'stamp'
  const bandAtTop = stamp || art.border === 'signal'
  const css = `:root {
    --am-ornament: ${id};
    --am-ink: ${art.ink};
    ${art.contentsPaper ? `--am-contents-paper: ${art.contentsPaper};` : ''}
    ${art.headerTint ? `--am-header: ${art.headerTint}; --am-tab-color: var(--themeColor);` : ''}
    --am-foil: ${art.accent};
    --am-rail: ${illustration(art, rails[art.rule], 100, 10, false)};
    --am-still: ${image(art.base, 72, 28)};
    --am-moving: ${image(art.detail, 72, 28)};
    --am-band: ${illustration(art, motif, 32, 6, false)};
    --am-band-edge: ${bandAtTop ? 'top' : 'bottom'};
    --am-corner-edge: ${bandAtTop ? 'bottom' : 'top'};
    --am-corner: ${image(art.corner, 36, 24)};
    --am-tab-shape: ${tabs[art.tab]};
    --am-tab-cut: ${cuts[art.tab] ?? 'none'};
    --am-tab-art: ${art.tabArt};
    --am-seal-shape: ${stamp || art.rule === 'orbit' ? '50%' : tabs[art.tab]};
    --am-mark: ${image(art.mark)};
    --am-end: ${image(art.end, 64, 10)};
    --am-seal: ${image(art.seal, 26, 26)};
    --am-landscape: ${image(art.scene, 192, 80)};
    --am-shift: ${shifts[art.motion]};
    --am-duration: ${art.duration}ms;
  }
  ${styles}
  ${feedback}`
  cachedOrnamentCss.set(id, css)
  return css
}
