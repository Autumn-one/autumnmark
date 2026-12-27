import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { featuredThemes } from '../packages/desktop/src/common/theme'
import { mediaReference, type FeaturedIndex } from '../packages/desktop/src/shared/featuredPack'
import { battleSounds, scenes } from '../packages/desktop/src/renderer/src/themeExperience/registry'

const effectsDirectories: Record<string, string> = {
  youji: 'youji',
  shanks: 'shanks',
  'moon-lions': 'moonLions',
  'gear-fourth': 'gearFourth',
  'xianni-danxin': 'danxin',
  'xianni-moon': 'moon',
  'willow-god': 'willow',
  'huang-tiandi': 'huang',
  'seven-gods': 'sevenGods',
  shisui: 'shisui',
  dorothy: 'dorothy'
}

export function featuredIndex(root: string, previous: FeaturedIndex): FeaturedIndex {
  const index: FeaturedIndex = { version: 1, themes: {} }
  const covers = readdirSync(join(root, 'themeCovers/art'))
  for (const { id } of featuredThemes) {
    const scene = scenes[id]
    const paths = new Set<string>()
    const sheet = (name: string, directory = 'assets/themes') => {
      const file = directory + '/' + name + '.css'
      const css = readFileSync(join(root, file), 'utf8')
      if (name === id + '.theme') paths.add(file)
      for (const [, asset] of css.matchAll(mediaReference)) paths.add(directory + '/' + asset)
    }
    sheet(id + '.theme')
    if (id.startsWith('xianni-')) sheet('xianni')
    const directory = effectsDirectories[id]
    if (directory) {
      const folder = 'themeInteraction/' + directory
      for (const file of readdirSync(join(root, folder))) {
        if (file.endsWith('.webp')) paths.add(folder + '/' + file)
      }
    }
    if (id === 'eight-gates') {
      for (const sprite of ['dragon', 'tiger', 'titles']) paths.add('assets/themes/eight-gates/' + sprite + '.webp')
    }
    if (id === 'kimimaro') sheet('kimimaro', 'themeMotion')
    if (id === 'double-pupils') {
      paths.add('assets/themes/anime/double-pupils-iris.webp')
      paths.add('assets/themes/anime/double-pupils-qilin.webp')
    }
    const side = 'assets/themes/anime/' + id + '-side.webp'
    if (existsSync(join(root, side))) {
      sheet('anime')
      paths.add(side)
    }
    for (const file of covers) {
      if (file.startsWith(id + '-') && file.endsWith('.webp')) paths.add('themeCovers/art/' + file)
    }
    const gestures = id === 'seven-gods' ? Object.values(battleSounds) : []
    for (const sound of [scene.music, scene.ambient, scene.effects, 'paper', 'chime', ...gestures]) {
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
