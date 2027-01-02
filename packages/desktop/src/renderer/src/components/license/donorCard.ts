import { APP_NAME } from '@shared/brand'

const serif = 'Georgia, "Songti SC", "Noto Serif CJK SC", SimSun, serif'
const gold = '#f6cf84'

// Only these public lines and the bundled illustration go into the clipboard bitmap.
export function drawDonorCard(
  canvas: HTMLCanvasElement,
  illustration: HTMLImageElement | null,
  text: { title: string; subtitle: string; kicker: string }
): void {
  canvas.width = 1536
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not render donor card')
  const { width, height } = canvas
  ctx.fillStyle = '#062937'
  ctx.fillRect(0, 0, width, height)
  if (illustration) ctx.drawImage(illustration, 0, 0, width, height)

  ctx.save()
  ctx.strokeStyle = '#ffe2a5b3'
  ctx.lineWidth = 2
  ctx.strokeRect(26, 26, width - 52, height - 52)
  for (const x of [0, width]) {
    for (const y of [0, height]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(x ? -1 : 1, y ? -1 : 1)
      ctx.strokeStyle = gold
      ctx.stroke(new Path2D('M42 153V78Q77 76 78 42H153M42 42Q44 64 64 64Q64 44 42 42Z'))
      ctx.restore()
    }
  }

  const center = illustration ? 342 : width / 2
  ctx.translate(center, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = gold
  ctx.font = '54px Georgia, serif'
  ctx.letterSpacing = '2px'
  ctx.fillText(APP_NAME, 0, 184)
  ctx.strokeStyle = '#fbd890bd'
  ctx.stroke(new Path2D('M-170 265H-30M30 265H170M-120 551H-24M24 551H120'))
  ctx.fill(new Path2D('M0 248Q2 263 17 265Q2 267 0 282Q-2 267 -17 265Q-2 263 0 248M0 542L8 551L0 560L-8 551Z'))

  const foil = ctx.createLinearGradient(0, 308, 0, 433)
  foil.addColorStop(0, '#efb55b')
  foil.addColorStop(0.42, '#fff5cd')
  foil.addColorStop(1, '#f0af4b')
  ctx.fillStyle = foil
  ctx.font = '118px Georgia, "Kaiti SC", KaiTi, "Songti SC", "Noto Serif CJK SC", SimSun, serif'
  ctx.letterSpacing = '5px'
  ctx.fillText(text.title, 0, 374, 500)
  ctx.fillStyle = '#fff4da'
  ctx.font = `40px ${serif}`
  ctx.letterSpacing = '1px'
  ctx.fillText(text.subtitle, 0, 482, 520)
  ctx.fillStyle = gold
  ctx.font = '500 36px system-ui, sans-serif'
  ctx.fillText(text.kicker, 0, 622, 510)
  ctx.restore()
}
