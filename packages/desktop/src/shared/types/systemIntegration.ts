export const integrationGroups = ['folders', 'text', 'code'] as const
export type IntegrationGroup = typeof integrationGroups[number]
export type IntegrationState = 'off' | 'on' | 'stale'
export interface IntegrationStatus {
  states: Record<IntegrationGroup, IntegrationState> | null
  extensions: { text: readonly string[]; code: readonly string[] }
}
