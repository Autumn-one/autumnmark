import { diskImageInfo } from '@shared/diskImage'
import { embeddedImageFilename } from '@shared/embeddedImage'
import { t } from '@/i18n'
import { dataURLToFile } from './dataURLToFile'
import { moveImageToFolder } from './fileSystem'
import { videoFile } from './video'
import { diskVideoPath } from './videoAttachments'

export function mediaFolderName(template: string, filename: string) {
  return (template || 'assets').replace(/\$\{filename\}/g, () => filename.replace(/\.[^.]+$/, ''))
}

export async function saveRelativeMedia(src: string, kind: 'image' | 'video', pathname: string, outputDir: string) {
  const directory = window.path.dirname(pathname)
  const cached = kind === 'video' ? diskVideoPath(src) : undefined
  let relative: string
  if (diskImageInfo(src)) {
    const asset = await window.electron.ipcRenderer.invoke('mt::media::save-image', src, outputDir, 'asset')
    relative = window.path.relative(directory, asset)
  } else if (cached) {
    await window.fileUtils.ensureDir(outputDir)
    const asset = await window.fileUtils.copyWithContentHash(cached, outputDir)
    relative = window.path.relative(directory, asset)
  } else {
    const file = kind === 'video' ? await videoFile(src) : dataURLToFile(src)
    if (!file) throw new Error(t('embeddedImage.invalid'))
    const asset = new File([file], embeddedImageFilename(kind, file.type), { type: file.type })
    relative = await moveImageToFolder(pathname, asset, outputDir, true, pathname)
  }
  return relative.replace(/\\/g, '/').split('/').map(segment =>
    encodeURIComponent(segment).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')
  ).join('/')
}
