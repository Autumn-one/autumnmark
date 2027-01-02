import { useEditorStore } from '@/store/editor'

export function useStudyStore() {
  const editor = useEditorStore()
  return {
    openGeneration: (_pathname: string) => editor.OPEN_STUDY(),
    fromSelection: (_kind: 'basic' | 'cloze' | 'ai', _text: string) => editor.OPEN_STUDY()
  }
}
