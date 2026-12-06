import type { DocumentChatImage } from '@shared/documentChat'

const maxImageDimension = 1600

async function prepareImage({ reference, url }: DocumentChatImage): Promise<DocumentChatImage | undefined> {
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, maxImageDimension / Math.max(image.naturalWidth, image.naturalHeight))
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) return
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { reference, url: canvas.toDataURL('image/jpeg', 0.85) }
  } catch {
    return undefined
  }
}

export async function prepareDocumentChatImages(images: DocumentChatImage[]): Promise<DocumentChatImage[]> {
  const prepared: DocumentChatImage[] = []
  for (const image of images) {
    const result = await prepareImage(image)
    if (result) prepared.push(result)
  }
  return prepared
}
