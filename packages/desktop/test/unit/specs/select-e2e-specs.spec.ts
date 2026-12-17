import { describe, expect, it } from 'vitest'
import { isVersionOnlyManifestDiff, selectE2ESpecs } from '../../../../../scripts/select-e2e-specs.mjs'

const AVAILABLE_SPECS = [
  'buffered-document-boundaries.spec.ts',
  'buffered-edit-scroll.spec.ts',
  'buffered-outline.spec.ts',
  'buffered-scroll.spec.ts',
  'code-block-height.spec.ts',
  'export-pdf.spec.ts',
  'large-file-editing.spec.ts',
  'large-file-operations.spec.ts',
  'launch.spec.ts',
  'packaged-table-layout.spec.ts',
  'reading-position.spec.ts',
  'save-roundtrip.spec.ts',
  'save-viewport-handoff.spec.ts',
  'stitched-scroll.spec.ts',
  'table-layout.spec.ts'
]

describe('select-e2e-specs', () => {
  it('selects targeted specs for scoped desktop and muya changes plus version-only manifest bumps', () => {
    const plan = selectE2ESpecs(
      [
        'package.json',
        'packages/desktop/package.json',
        'packages/website/content/docs/CHANGELOG.md',
        'packages/desktop/src/renderer/src/components/editorWithTabs/largeFileViewport.ts',
        'packages/muya/src/block/gfm/table/table.ts',
        'packages/desktop/test/e2e/buffered-scroll.spec.ts'
      ],
      AVAILABLE_SPECS,
      { versionOnlyManifests: ['package.json', 'packages/desktop/package.json'] }
    )

    expect(plan.mode).toBe('targeted')
    expect(plan.shards).toEqual([1])
    expect(plan.specs).toContain('launch.spec.ts')
    expect(plan.specs).toContain('save-roundtrip.spec.ts')
    expect(plan.specs).toContain('buffered-scroll.spec.ts')
    expect(plan.specs).toContain('table-layout.spec.ts')
    expect(plan.specs).not.toContain('export-pdf.spec.ts')
  })

  it('skips E2E for docs, website, and unit-test-only changes', () => {
    const plan = selectE2ESpecs(
      [
        'packages/website/content/docs/CHANGELOG.md',
        'packages/desktop/test/unit/specs/large-file.spec.ts',
        'packages/muya/src/selection/__tests__/TableRectSelection.spec.ts'
      ],
      AVAILABLE_SPECS
    )

    expect(plan.mode).toBe('skip')
    expect(plan.shards).toEqual([])
  })

  it('runs smoke specs when only E2E/CI workflow files change', () => {
    const plan = selectE2ESpecs(
      ['.github/workflows/e2e.yml', 'scripts/select-e2e-specs.mjs'],
      AVAILABLE_SPECS
    )

    expect(plan.mode).toBe('targeted')
    expect(plan.specs).toEqual(['launch.spec.ts', 'save-roundtrip.spec.ts'])
    expect(plan.shards).toEqual([1])
  })

  it('falls back to a 4-shard full run for dependency or preload changes', () => {
    const plan = selectE2ESpecs(['packages/desktop/src/preload/index.ts'], AVAILABLE_SPECS)

    expect(plan.mode).toBe('full')
    expect(plan.shards).toEqual([1, 2, 3, 4])
  })

  it('detects version-only manifest diffs accurately', () => {
    const versionOnly = [
      '@@ -1,4 +1,4 @@',
      ' {',
      '-  "version": "0.30.22",',
      '+  "version": "0.30.23",',
      '   "private": true'
    ].join('\n')
    const depChange = [
      '@@ -10,4 +10,5 @@',
      '-  "version": "0.30.22",',
      '+  "version": "0.30.23",',
      '+  "foo": "^1.0.0"'
    ].join('\n')

    expect(isVersionOnlyManifestDiff(versionOnly)).toBe(true)
    expect(isVersionOnlyManifestDiff(depChange)).toBe(false)
  })
})
