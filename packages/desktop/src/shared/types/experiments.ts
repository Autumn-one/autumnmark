export interface Experiments {
  version: 1
  showEntry: boolean
  features: Record<string, never>
}

export const defaultExperiments = (): Experiments => ({
  version: 1,
  showEntry: false,
  features: {}
})

export type ExperimentResult = 'saved' | 'busy' | 'failed'
