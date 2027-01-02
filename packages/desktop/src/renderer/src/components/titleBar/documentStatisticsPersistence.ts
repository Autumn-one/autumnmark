import { ref } from 'vue'
import type { FileWordCount } from '@shared/types/files'

export type StatMetric = keyof FileWordCount
export type StatusField = StatMetric | 'encoding'

export const DOCUMENT_STATISTICS_METRIC_STORAGE_KEY = 'document-statistics-metric'
export const STAT_METRICS: readonly StatMetric[] = ['word', 'character', 'paragraph', 'all']
const fields: readonly StatusField[] = [...STAT_METRICS, 'encoding']

export const loadStatusFields = (): StatusField[] => {
  try {
    const value = localStorage.getItem(DOCUMENT_STATISTICS_METRIC_STORAGE_KEY)
    if (!value) return ['word']
    const legacy = STAT_METRICS.find(metric => metric === value)
    if (legacy) return [legacy]
    const list: unknown = JSON.parse(value)
    if (!Array.isArray(list) || !list.every(item => fields.includes(item))) return ['word']
    return fields.filter(field => list.includes(field))
  } catch {
    return ['word']
  }
}

export const statusFields = ref(loadStatusFields())

export function setStatusField(field: StatusField, visible: boolean): void {
  statusFields.value = fields.filter(key => key === field ? visible : statusFields.value.includes(key))
  try {
    localStorage.setItem(DOCUMENT_STATISTICS_METRIC_STORAGE_KEY, JSON.stringify(statusFields.value))
  } catch {
    // All panes share the in-memory choice even when storage is unavailable.
  }
}

window.addEventListener('storage', event => {
  if (event.key === DOCUMENT_STATISTICS_METRIC_STORAGE_KEY || event.key === null) statusFields.value = loadStatusFields()
})
