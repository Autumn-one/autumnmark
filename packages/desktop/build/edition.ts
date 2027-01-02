import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function editionAliases(desktop: string) {
  const pro = process.env.AUTUMNMARK_PRO === '1'
  const root = resolve(desktop, pro ? '.pro/src' : 'src/community')
  if (pro) {
    const version = readFileSync(resolve(root, '../host-api'), 'utf8').trim()
    if (version !== '1' || !existsSync(resolve(root, 'main.ts')) || !existsSync(resolve(root, 'renderer.ts'))) {
      throw new Error('Missing or incompatible AutumnMark Pro checkout')
    }
  }
  return { '@pro': root, '@host': resolve(desktop, 'src') }
}
