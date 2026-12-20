export const integrationGroups = ['folders', 'files'] as const
export type IntegrationGroup = typeof integrationGroups[number]
export type IntegrationState = 'off' | 'on' | 'stale'
export interface IntegrationStatus {
  states: Record<IntegrationGroup, IntegrationState> | null
}
