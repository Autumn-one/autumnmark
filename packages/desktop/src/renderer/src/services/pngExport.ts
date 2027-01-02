import type { IMuyaOptions } from '@muyajs/core'
import type { PngRequest, PngResult } from '@shared/types/pngExport'
import { t } from '@/i18n'
import notice from './notification'

export class PngSizeError extends Error {}

async function runExport(request: PngRequest, prepare: () => Promise<string | void>): Promise<PngResult> {
  const ipc = window.electron.ipcRenderer
  const job = await ipc.invoke('mt::png::begin', request)
  if (typeof job === 'string') return job
  let html: string | void
  try {
    html = await prepare()
  } catch (error) {
    await ipc.invoke('mt::png::finish', job.id, null)
    throw error
  }
  return ipc.invoke('mt::png::finish', job.id, html ?? null)
}

export async function exportPng(request: PngRequest, prepare: () => Promise<string | void>): Promise<PngResult> {
  let result: PngResult
  try {
    result = await runExport(request, prepare)
  } catch (error) {
    console.error('PNG export failed', error)
    result = error instanceof PngSizeError ? 'tooLarge' : 'failed'
  }
  if (result !== 'canceled' && (request.target !== 'code' || result === 'tooLarge')) {
    const success = result === 'saved' || result === 'copied' || result === 'savedAndCopied'
    void notice.notify({
      message: t(`pngExport.${result}`),
      type: success ? 'primary' : result === 'savedCopyFailed' ? 'warning' : 'error',
      time: success ? 2600 : 6000
    }).catch(() => {})
  }
  return result
}

export const copyCodeBlockImage: NonNullable<IMuyaOptions['copyCodeBlockImage']> = async(source, info, options, block) => {
  // A paged document can unmount the source block while its full text is being read.
  const layout = {
    width: block.getBoundingClientRect().width,
    language: block.dataset.readingLanguage ?? '',
    classes: ['mu-fenced-code', 'mu-tilde-fence', 'mu-indented-code', 'mu-code-block-annotated', 'mu-line-numbers']
      .filter(name => block.classList.contains(name)),
    useThemeFont: !!block.closest('.use-theme-font')
  }
  const result = await exportPng({ target: 'code', action: 'copy' }, async() => {
    const text = await source
    if (!text) return
    if (text.length > 1024 * 1024 || text.split('\n', 2001).length > 2000) throw new PngSizeError()
    const { codeBlockImageHtml } = await import('@/util/codeBlockImage')
    return codeBlockImageHtml(text, info, options, layout)
  })
  return result === 'copied'
}
