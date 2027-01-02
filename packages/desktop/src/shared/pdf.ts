export const isPdfPath = (path?: string | null): boolean => !!path && /\.pdf$/i.test(path)

export function pdfPage(anchor?: string): number | undefined {
  const match = /^page=([1-9]\d{0,8})$/i.exec(anchor ?? '')
  return match ? Number(match[1]) : undefined
}

export type PdfSource = { url: string } | { error: 'missing' | 'invalid' }
