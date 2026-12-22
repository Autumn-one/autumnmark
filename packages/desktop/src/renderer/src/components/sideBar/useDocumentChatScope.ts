import { computed, nextTick, ref, shallowRef, watch, type Ref } from 'vue'
import type { DocumentChatSnapshot, DocumentChatTarget } from '@shared/documentChat'
import { jsonMarkdownBytes } from '@shared/documentChatContext'
import { usesMarkdownViewport, type IFileState } from '@shared/types/files'

interface ScopeOptions {
  target: Readonly<Ref<DocumentChatTarget | undefined>>
  tab: Readonly<Ref<IFileState | undefined>>
  budget: Readonly<Ref<number>>
  maximumBudget: Readonly<Ref<number>>
  currentId: () => string | undefined
  loading: () => boolean
  editable: () => boolean
  read: (target: DocumentChatTarget, limit: number) => Promise<DocumentChatSnapshot | null | undefined>
}

type Measurement = number | { exceeds: number } | 'unavailable'

export function useDocumentChatScope({ target, tab, budget, maximumBudget, currentId, loading, editable, read }: ScopeOptions) {
  const active = computed(() => !!tab.value && tab.value.id === currentId())
  const source = computed(() => {
    if (!target.value || !maximumBudget.value || (active.value && loading())) return
    return tab.value ? 'tab:' + tab.value.id : 'file:' + (target.value.pathname || target.value.id)
  })
  const measurement = shallowRef<Measurement>()
  const measuring = ref(false)
  const revision = ref(0)
  const documentScope = computed(() => {
    if (!target.value) return
    if (!budget.value || measurement.value === 'unavailable') return 'unavailable'
    if (measurement.value === undefined) return 'loading'
    if (typeof measurement.value === 'number' && measurement.value <= budget.value) return 'full'
    if (!active.value) return 'open'
    return usesMarkdownViewport(tab.value) ? 'viewport' : 'oversized'
  })
  // The hint may keep the last measurement during edits, but sending must use the new one.
  const waitingForScope = computed(() => documentScope.value === 'loading' || (!!budget.value && measuring.value))

  watch([maximumBudget, source, editable, active, () => tab.value?.pathname, () => tab.value?.markdown,
    () => tab.value?.largeFileEdits, () => tab.value?.largeFileVersion, () => tab.value?.bufferedContentRevision,
    () => tab.value?.bufferedMemory, revision] as const, (values, previous, onCleanup) => {
    const [limit, key, canEdit] = values
    const document = target.value
    if (!key || !document) {
      measurement.value = undefined
      measuring.value = false
      return
    }
    const changed = key !== previous[1] || canEdit !== previous[2]
    const result = measurement.value
    const onlyBudgetChanged = values.every((value, index) => index === 0 || value === previous[index])
    if (onlyBudgetChanged && !measuring.value &&
      (typeof result === 'number' || (typeof result === 'object' && limit <= result.exceeds))) return

    if (changed) measurement.value = undefined
    measuring.value = true
    let current = true
    const measure = async() => {
      if (!current) return
      try {
        const snapshot = await read(document, limit)
        if (!current) return
        if (snapshot === undefined) measurement.value = 'unavailable'
        else if (snapshot === null) measurement.value = { exceeds: limit }
        else measurement.value = jsonMarkdownBytes(snapshot.markdown)
      } catch {
        if (current) measurement.value = 'unavailable'
      } finally {
        if (current) measuring.value = false
      }
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    if (changed) void nextTick(measure)
    else timer = setTimeout(measure, 100)
    onCleanup(() => {
      current = false
      clearTimeout(timer)
    })
  }, { immediate: true })

  function refreshScope() {
    revision.value++
  }

  return { documentScope, waitingForScope, refreshScope }
}
