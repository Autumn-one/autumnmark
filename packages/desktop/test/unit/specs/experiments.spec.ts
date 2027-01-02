// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { defaultExperiments } from '@shared/types/experiments'
import { ExperimentFile, isExperiments } from 'main_renderer/preferences/experiments'

let directory: string
let file: string
const pinned = { ...defaultExperiments(), showEntry: true }

beforeEach(() => {
  directory = mkdtempSync(path.join(os.tmpdir(), 'am-experiments-'))
  file = path.join(directory, 'experiments.json')
})

afterEach(() => rmSync(directory, { recursive: true, force: true }))

it('starts hidden without writing a file and preserves explicit choices across restarts', () => {
  const store = new ExperimentFile(directory)
  expect(store.state).toEqual(defaultExperiments())
  expect(existsSync(file)).toBe(false)
  store.save(pinned)
  expect(new ExperimentFile(directory).state).toEqual(pinned)
  store.save(defaultExperiments())
  expect(new ExperimentFile(directory).state).toEqual(defaultExperiments())
})

it('ignores retired folderSync flags from legacy files without throwing or granting sync', () => {
  for (const flag of [true, false]) {
    writeFileSync(file, JSON.stringify({ version: 1, showEntry: true, features: { folderSync: flag } }))
    expect(isExperiments({ version: 1, showEntry: true, features: { folderSync: flag } })).toBe(false)
    expect(new ExperimentFile(directory).state).toEqual({ version: 1, showEntry: true, features: {} })
  }
})

it.each([
  null, {}, { ...pinned, version: 2 }, { ...pinned, showEntry: 0 }, { ...pinned, other: true },
  { ...pinned, features: { folderSync: 'false' } }, { ...pinned, features: { folderSync: true, other: true } },
  { ...pinned, features: { unknownFeature: true } }
])('rejects unsupported switches and leaves the original file intact for %j', value => {
  const contents = JSON.stringify(value)
  expect(isExperiments(value)).toBe(false)
  writeFileSync(file, contents)
  expect(new ExperimentFile(directory).state).toEqual(defaultExperiments())
  expect(readFileSync(file, 'utf8')).toBe(contents)
})

it('leaves broken JSON untouched and does not change memory on write failure', () => {
  writeFileSync(file, '{')
  expect(new ExperimentFile(directory).state).toEqual(defaultExperiments())
  expect(readFileSync(file, 'utf8')).toBe('{')
  const blocked = new ExperimentFile(file)
  expect(() => blocked.save(pinned)).toThrow()
  expect(blocked.state).toEqual(defaultExperiments())
})
