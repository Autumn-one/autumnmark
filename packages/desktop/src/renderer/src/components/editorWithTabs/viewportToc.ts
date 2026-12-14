import type { IMuyaOptions, Muya } from '@muyajs/core'
import { watch } from 'vue'
import bus from '@/bus'
import { useEditorStore } from '@/store/editor'

export function useViewportToc(view: () => Muya | null | undefined): IMuyaOptions['getViewportOutline'] {
  const store = useEditorStore()
  watch(() => store.bufferedOutline, () => view()?.editor.refreshTableOfContents())
  return id => {
    const file = store.currentFile
    if (file?.id !== id || !file.bufferedViewportPartial) return
    const outline = store.bufferedOutline
    if (outline?.fileId !== id || outline.failed || outline.scannedPages < outline.pageCount) return
    const { items, liveTitles } = outline
    return {
      items: liveTitles ? items.map(item => {
        const title = liveTitles.get(item.slug)
        return title ? { ...item, ...title } : item
      }) : items,
      reveal: slug => bus.emit('scroll-to-header', slug)
    }
  }
}
