export const assistantSourceNames = ['markdown', 'themeCss', 'baseCss'] as const

export type AssistantSource = (typeof assistantSourceNames)[number]
export type AssistantSources = Partial<Record<AssistantSource, string>>
type ContextData = AssistantSources & { unavailableContext?: AssistantSource[] }

export { assistantReadInstructions as readContextInstructions } from '@shared/documentChatContext'

export function availableContext(sources: AssistantSources): AssistantSource[] {
  return assistantSourceNames.filter(source => sources[source] !== undefined)
}

export function parseContextReads(value: unknown): AssistantSource[] | undefined {
  if (!Array.isArray(value) || !value.length || value.length > assistantSourceNames.length ||
    !value.every(source => assistantSourceNames.includes(source))) return
  return assistantSourceNames.filter(source => value.includes(source))
}

export function fitContextSources(
  sources: AssistantSources, requested: readonly AssistantSource[], fits: (data: ContextData) => boolean
): ContextData {
  let data: ContextData = { unavailableContext: [...requested] }
  for (const source of requested) {
    const value = sources[source]
    if (value === undefined) continue
    const remaining = data.unavailableContext?.filter(item => item !== source)
    const next = { ...data, [source]: value, unavailableContext: remaining?.length ? remaining : undefined }
    if (fits(next)) data = next
  }
  if (!requested.length) return {}
  return data
}
