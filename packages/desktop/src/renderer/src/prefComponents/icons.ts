import { h, type FunctionalComponent } from 'vue'

function icon(d: string): FunctionalComponent {
  return () => h('svg', {
    viewBox: '0 0 24 24',
    width: '1em',
    height: '1em',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.65,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': true
  }, [h('path', { d })])
}

export const Settings = icon('M10 2.5h4l.8 2.4 2 .99 2.55-.55L21.3 9l-1.7 1.8v2.4l1.7 1.8-1.95 3.66-2.55-.55-2 .99-.8 2.4h-4l-.8-2.4-2-.99-2.55.55L2.7 15l1.7-1.8v-2.4L2.7 9l1.95-3.66 2.55.55 2-.99zM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0')
export const WindowLayout = icon('M5.5 4h13a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM2.5 9h19M8.5 9v11')
export const Palette = icon('M12 2.5a9.5 9.5 0 0 0 0 19c2.1 0 3.1-1.6 2.4-3.1l-.6-1.3a2 2 0 0 1 1.9-2.9h2.1c2.7 0 3.8-2.2 3.6-4.3-.4-4.2-4.7-7.4-9.4-7.4ZM6.5 12h.6m2-4.2h.6m4.8.2h.6')
export const Pencil = icon('m14.8 5 2.2-2.2a2.2 2.2 0 0 1 3.1 0L21.3 4a2.2 2.2 0 0 1 0 3.1L8.2 20.2l-6 1.5 1.5-6L14.8 5Zm-.1.1L19 9.4M3.7 15.7l4.5 4.5')
export const Folder = icon('M2.5 17.7V6a2 2 0 0 1 2-2h5l2 2.5h7.7a2 2 0 0 1 2 2v1.3M2.5 17.7A1.7 1.7 0 0 0 4.3 20h13.8a2.3 2.3 0 0 0 2.2-1.7l1.8-6.7a1.4 1.4 0 0 0-1.4-1.8H6a2 2 0 0 0-2 1.5z')
export const Sync = icon('M3 10a9.2 9.2 0 0 1 16-4l1.7 2M21 14A9.2 9.2 0 0 1 5 18l-1.7-2M21 3v5.5h-5.5M3 21v-5.5h5.5')
export const MarkdownFile = icon('M5 2.5h9L20 9v10.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-16zM13.5 3v6h6M8.5 17v-5l3.5 3.7 3.5-3.7v5')
export const ImageFile = icon('M5.6 3.1h12.8a2.8 2.8 0 0 1 2.8 2.8v12.2a2.8 2.8 0 0 1-2.8 2.8H5.6a2.8 2.8 0 0 1-2.8-2.8V5.9a2.8 2.8 0 0 1 2.8-2.8ZM9.8 8.4a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0M4 20l5-5 2 2 6.2-6.5 4 4')
export const Keyboard = icon('M4.1 5h15.8a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5H4.1a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 4.1 5ZM5.5 9h.2m4 0h.2m4 0h.2m4 0h.2M5.5 12.3h.2m4 0h.2m4 0h.2m4 0h.2M8 15.6h8')
export const Chip = icon('M7.3 4.3h9.4a3 3 0 0 1 3 3v9.4a3 3 0 0 1-3 3H7.3a3 3 0 0 1-3-3V7.3a3 3 0 0 1 3-3ZM8.8 8.8h6.4v6.4H8.8zM8 2v2m4-2v2m4-2v2M8 20v2m4-2v2m4-2v2M2 8h2m-2 4h2m-2 4h2M20 8h2m-2 4h2m-2 4h2')
export const Book = icon('M12 6C8 3.5 4.5 4 2 4.5v14c4-1 6-1 10 1.5 4-2.5 6-2.5 10-1.5v-14c-2.5-.5-6-1-10 1.5v14')
export const Languages = icon('M2.1 5.3h12.5M8.4 2.2v3.1M12.2 6c-1.3 5.7-5 9-9.3 11.2m1.9-8.6c1.2 2.9 3.2 5.2 6.2 7.1M12 21l4.9-12L22 21m-8.1-4h6.2')
export const Heart = icon('M12 21 3.9 12.3A5.8 5.8 0 0 1 12 4.4a5.8 5.8 0 0 1 8.1 7.9Z')
export const Globe = icon('M21.6 12A9.6 9.6 0 1 1 2.4 12a9.6 9.6 0 1 1 19.2 0ZM2.4 12h19.2M12 2.4C6.6 7.2 6.6 16.8 12 21.6 17.4 16.8 17.4 7.2 12 2.4Z')
export const Monitor = icon('M4.5 3.5h15A2.5 2.5 0 0 1 22 6v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 15V6a2.5 2.5 0 0 1 2.5-2.5ZM12 17.5V21m-4 0h8')
export const Sparkles = icon('M10 4C8.8 10.2 7.6 11.5 1.7 13c5.9 1.4 7.2 2.8 8.3 8.6 1.5-5.8 2.6-7.2 8.5-8.6-5.9-1.5-7-2.8-8.5-9ZM18.9 1.7v6m-3-3h6')
export const Layers = icon('m12 2.5 9.5 5-9.5 5-9.5-5zM2.5 12 12 17l9.5-5m-19 4.5 9.5 5 9.5-5')
export const ArrowUpRight = icon('M6 18 18.5 5.5m-11 0h11v11')
export const Checkmark = icon('m4.8 12.3 4.7 4.8 10-10.4')
