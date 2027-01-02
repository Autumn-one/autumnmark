import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundledThemes } from '../packages/desktop/src/common/theme'
import { mediaReference, type FeaturedIndex } from '../packages/desktop/src/shared/featuredPack'
import { scenes } from '../packages/desktop/src/renderer/src/themeExperience/registry'

export function featuredIndex(root: string, previous: FeaturedIndex): FeaturedIndex {
  const index: FeaturedIndex = { version: 1, themes: {} }
  for (const { id } of bundledThemes) {
    const scene = scenes[id]
    const paths = new Set<string>()
    const sheet = (name: string, directory = 'assets/themes') => {
      const file = directory + '/' + name + '.css'
      const css = readFileSync(join(root, file), 'utf8')
      if (name === id + '.theme') paths.add(file)
      for (const [, asset] of css.matchAll(mediaReference)) paths.add(directory + '/' + asset)
    }
    sheet(id + '.theme')
    for (const sound of [scene.music, scene.ambient, scene.effects, 'paper', 'chime']) {
      paths.add('themeAudio/sounds/' + sound + '.ogg')
    }
    const files: Record<string, string> = {}
    for (const path of [...paths].sort()) {
      const raw = readFileSync(join(root, path))
      const bytes = /\.(css|svg)$/.test(path) ? raw.toString().replaceAll('\r\n', '\n') : raw
      files[path] = createHash('sha256').update(bytes).digest('hex')
    }
    const last = previous.themes[id]
    const revision = last && JSON.stringify(files) === JSON.stringify(last.files) ? last.revision : (last?.revision ?? 0) + 1
    index.themes[id] = { revision, files }
  }
  return index
}

if (process.argv[1]?.endsWith('featured-themes.ts')) {
  const root = join(import.meta.dirname, '../packages/desktop')
  const file = join(root, 'featured-themes.json')
  const previous = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { themes: {} }
  const index = featuredIndex(join(root, 'src/renderer/src'), previous)
  writeFileSync(file, JSON.stringify(index, null, 2) + '\n')
}
