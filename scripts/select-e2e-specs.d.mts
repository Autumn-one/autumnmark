export interface E2ESelectionPlan {
  mode: 'targeted' | 'full' | 'skip'
  specs: string[]
  shards: number[]
  reason: string
}

export interface SelectE2ESpecsOptions {
  versionOnlyManifests?: string[]
}

export function isVersionOnlyManifestDiff(diffText: string): boolean
export function selectE2ESpecs(
  changedFiles: string[],
  availableSpecs: string[],
  options?: SelectE2ESpecsOptions
): E2ESelectionPlan
