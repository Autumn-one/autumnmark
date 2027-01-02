// Slugs belong to top-level Markdown blocks, so count each of their visible representations once.
// Raw HTML and headings inside quotes or lists must not shift the indices of later sections.
export const TOP_LEVEL_HEADINGS_SELECTOR = [
  '.mu-container > :is(h1,h2,h3,h4,h5,h6):not(.mu-quiz-source)',
  '.mu-container > .mu-columns > .mu-column > :is(h1,h2,h3,h4,h5,h6)',
  '.mu-container > .mu-kanban > .mu-kanban-column > :is(h1,h2,h3,h4,h5,h6)',
  '.mu-container > .mu-quiz:not([hidden]) > .mu-quiz-question > .mu-quiz-prompt'
].join(', ')

/** Clearance in CSS pixels between a revealed heading and the editor viewport. */
export const TOC_HEADING_TOP_GAP = 24

export const resolveTocHeadingElement = (
  container: Element,
  listToc: ReadonlyArray<{ slug?: unknown }>,
  slug: unknown
): Element | null => {
  const index = listToc.findIndex((item) => item.slug === slug)
  if (index < 0) return null
  const headings = container.querySelectorAll(TOP_LEVEL_HEADINGS_SELECTOR)
  return headings[index] ?? null
}

/**
 * Returns the scroll position that places a TOC heading below the editor's
 * visible top edge. The editor can move down when window chrome such as the tab
 * bar is shown, so the alignment is relative to the scroll container rather
 * than a fixed window coordinate.
 */
export const getTocHeadingScrollTop = (container: HTMLElement, heading: Element): number => {
  const containerTop = container.getBoundingClientRect().top
  const headingTop = heading.getBoundingClientRect().top
  return container.scrollTop + headingTop - containerTop - TOC_HEADING_TOP_GAP
}
