import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, link, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { mimeFromImagePath } from '@shared/embeddedImage'

async function siblingCopy(source: string, suffix: string, write: (temporary: string) => Promise<unknown>) {
  const { dir, name } = path.parse(source)
  const temporary = path.join(dir, '.' + randomUUID() + '.tmp')
  try {
    await write(temporary)
    for (let index = 0; ; index++) {
      const target = path.join(dir, name + (index ? ' (' + index + ')' : '') + suffix)
      try {
        try {
          await link(temporary, target)
        } catch (error) {
          const code = (error as NodeJS.ErrnoException).code
          if (code !== 'ENOTSUP' && code !== 'EPERM' && code !== 'ENOSYS') throw error
          await copyFile(temporary, target, constants.COPYFILE_EXCL)
        }
        return target
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      }
    }
  } finally {
    await rm(temporary, { force: true })
  }
}

export function saveConvertedImage(source: string, format: 'png' | 'jpeg' | 'webp', bytes: Uint8Array) {
  if (!path.isAbsolute(source) || !mimeFromImagePath(source) || !['png', 'jpeg', 'webp'].includes(format))
    throw new Error('Unsupported image conversion')
  return siblingCopy(source, format === 'jpeg' ? '.jpg' : '.' + format, target => writeFile(target, bytes, { flag: 'wx' }))
}
