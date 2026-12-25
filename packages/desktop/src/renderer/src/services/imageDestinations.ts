import { t } from '@/i18n'
import { usePreferencesStore } from '@/store/preferences'
import { diskImageInfo } from '@shared/diskImage'
import { effectivePiclistUrl, isValidPiclistUrl, normalizeUploadedImageUrl } from '@shared/piclist'
import { dataURLToFile } from '@/util/dataURLToFile'
import { diskImagePath } from '@/util/diskImage'
import { isFileExecutable, uploadImage, type UploadImagePreferences } from '@/util/fileSystem'
import { mediaFolderName, saveRelativeMedia } from '@/util/mediaAssets'
import { documentMediaSource } from './pastedImages'

export type ExternalTarget =
  | { mode: 'relative'; folder: string }
  | { mode: 'upload'; uploader: UploadImagePreferences }

export function relativeFolder(setting: string) {
  const folder = setting.trim().replace(/\\/g, '/').replace(/\/+$/, '')
  if (!folder || /^(?:\/|[a-z]:)/i.test(folder) || folder.split('/').includes('..')) return 'assets'
  return folder.split('/').filter(part => part && part !== '.').join('/') || 'assets'
}

function assetDirectory(pathname: string, template: string) {
  const { dirname, basename, resolve } = window.path
  const folder = relativeFolder(mediaFolderName(template, basename(pathname)))
  return resolve(dirname(pathname), folder)
}

export interface UploaderAvailabilityOptions {
  currentUploader: string
  cliScript: string
  piclistUrl?: string
  piclistPicbed?: string
  piclistConfigName?: string
  piclistHasServerKey?: boolean
  piclistKeyRevision?: number
}

export async function availableUploader(options: UploaderAvailabilityOptions): Promise<UploadImagePreferences | null> {
  const { currentUploader, cliScript } = options
  if (currentUploader === 'picgo') {
    const installed = await window.commandExists.exists('picgo')
    if (installed) return { currentUploader }
  } else if (currentUploader === 'piclist') {
    const piclistUrl = effectivePiclistUrl(options.piclistUrl)
    if (!isValidPiclistUrl(piclistUrl)) return null
    const status = await window.uploader.checkPiclist(piclistUrl)
    if (status.available) {
      return {
        currentUploader,
        piclistUrl,
        piclistPicbed: options.piclistPicbed ?? '',
        piclistConfigName: options.piclistConfigName ?? '',
        piclistHasServerKey: options.piclistHasServerKey ?? false,
        piclistKeyRevision: options.piclistKeyRevision ?? 0
      }
    }
  } else if (currentUploader === 'cliScript' && cliScript.trim()) {
    const executable = await isFileExecutable(cliScript)
    if (executable) return { currentUploader, cliScript }
  }
  return null
}

export function needsExternalImage(src: string, pathname: string, target: ExternalTarget) {
  if (/^data:image\/[\w.+-]+(?:;[\w-]+=[\w.+-]+)*;base64,/i.test(src)) return true
  if (/^(?:https?:)?\/\//i.test(src)) return target.mode === 'relative'
  if (/^file:\/\/|^[a-z]:[\\/]/i.test(src)) return true
  if (!src || src.startsWith('#') || /^[a-z][\w+.-]*:/i.test(src)) return false
  if (target.mode === 'upload') return true
  const path = documentMediaSource(src)
  if (window.path.isAbsolute(path)) return true
  const resolved = window.path.resolve(window.path.dirname(pathname), path)
  return !window.fileUtils.isSamePathSync(window.path.dirname(resolved), assetDirectory(pathname, target.folder))
}

function hostedImageUrl(value: unknown) {
  const normalized = normalizeUploadedImageUrl(value)
  if (normalized) return normalized
  throw new Error(t('mediaConversion.invalidUrl'))
}

export async function externalImage(src: string, pathname: string, aliases: string[], target: ExternalTarget) {
  if (target.mode === 'relative') {
    const output = assetDirectory(pathname, target.folder)
    const reference = await saveRelativeMedia(src, 'image', pathname, output)
    // All hard links share one Markdown destination, even with a filename-based folder template.
    const folder = window.path.relative(window.path.dirname(pathname), output)
    for (const alias of aliases) {
      const directory = window.path.resolve(window.path.dirname(alias), folder)
      if (!window.fileUtils.isSamePathSync(directory, output)) {
        await saveRelativeMedia(src, 'image', alias, directory)
      }
    }
    return reference
  }
  const { currentUploader, cliScript, piclistUrl, piclistPicbed, piclistConfigName, piclistHasServerKey, piclistKeyRevision } = usePreferencesStore()
  const { uploader } = target
  const piclistChanged =
    currentUploader === 'piclist' && (
      effectivePiclistUrl(piclistUrl) !== effectivePiclistUrl(uploader.piclistUrl) ||
      piclistPicbed !== (uploader.piclistPicbed ?? '') ||
      piclistConfigName !== (uploader.piclistConfigName ?? '') ||
      piclistHasServerKey !== (uploader.piclistHasServerKey ?? false) ||
      piclistKeyRevision !== (uploader.piclistKeyRevision ?? 0)
    )
  if (
    currentUploader !== uploader.currentUploader ||
    (currentUploader === 'cliScript' && cliScript !== uploader.cliScript) ||
    piclistChanged
  )
    throw new Error(t('mediaConversion.configureUploader'))
  const file = diskImageInfo(src)
    ? diskImagePath(await window.electron.ipcRenderer.invoke('mt::media::resolve-image', src))
    : dataURLToFile(src)
  if (!file) throw new Error(t('embeddedImage.invalid'))
  const result = await uploadImage(pathname, file, uploader)
  return hostedImageUrl(result)
}
