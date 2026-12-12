import {
  StreamingMediaProjector, type ISearchTextProjection
} from '@muyajs/core/utils/searchMediaProjection'

export const SEARCH_PROJECTION_MAX_UNITS = 32 * 1024 ** 2
export const SEARCH_PROJECTION_MAX_SPANS = 250_000

export interface SearchProjectionSnapshot extends ISearchTextProjection {
  /** Normalized source offsets, including the final end, independent of projected chunk boundaries. */
  pageStarts: number[]
}

export type SearchProjectionResult = { kind: 'snapshot'; snapshot: SearchProjectionSnapshot } | { kind: 'stream' }

export class SearchProjectionCapacityError extends Error {}

export async function prepareSearchProjection(
  pages: AsyncIterable<string> | Iterable<string>, signal?: AbortSignal
): Promise<SearchProjectionResult> {
  try {
    return { kind: 'snapshot', snapshot: await buildSearchProjection(pages, signal) }
  } catch (error) {
    signal?.throwIfAborted()
    if (error instanceof SearchProjectionCapacityError) return { kind: 'stream' }
    throw error
  }
}

export async function buildSearchProjection(
  pages: AsyncIterable<string> | Iterable<string>, signal?: AbortSignal
): Promise<SearchProjectionSnapshot> {
  const projector = new StreamingMediaProjector()
  const parts: string[] = []
  const spans: ISearchTextProjection['spans'] = []
  const pageStarts = [0]
  let units = 0
  const append = (result: ReturnType<StreamingMediaProjector['push']>) => {
    units += result.text.length
    if (spans.length + result.spans.length > SEARCH_PROJECTION_MAX_SPANS)
      throw new Error('Search media index exceeds the document limit')
    if (units > SEARCH_PROJECTION_MAX_UNITS)
      throw new SearchProjectionCapacityError('Search projection exceeds the snapshot capacity')
    parts.push(result.text)
    for (const span of result.spans) spans.push(span)
  }
  for await (const page of pages) {
    signal?.throwIfAborted()
    const text = page.replace(/\r\n?/g, '\n')
    if (pageStarts.length > 1_000_000) throw new Error('Search page index exceeds the document limit')
    pageStarts.push(pageStarts[pageStarts.length - 1] + text.length)
    append(projector.push(text))
  }
  append(projector.push('', true))
  signal?.throwIfAborted()
  return { text: parts.join(''), spans, sourceLength: pageStarts[pageStarts.length - 1], pageStarts }
}
