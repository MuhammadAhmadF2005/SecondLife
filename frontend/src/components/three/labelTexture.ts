import { CanvasTexture, SRGBColorSpace } from 'three'

/**
 * Draws the cell's printed sleeve. The canvas x axis wraps around the
 * circumference and y runs along the cell's height, so text is rotated to
 * read vertically like a printed 18650 wrapper.
 */
export function createSleeveTexture(anisotropy = 8) {
  const width = 2048
  const height = 2048
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const bg = ctx.createLinearGradient(0, 0, width, 0)
  bg.addColorStop(0, '#1a242b')
  bg.addColorStop(0.5, '#25313a')
  bg.addColorStop(1, '#1a242b')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)

  // Fine brushed streaks along the height.
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * width
    ctx.strokeStyle = `rgba(255,255,255,${Math.random() * 0.025})`
    ctx.lineWidth = Math.random() * 1.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + (Math.random() - 0.5) * 6, height)
    ctx.stroke()
  }

  // Hairline rings near both ends.
  ctx.fillStyle = 'rgba(0,213,232,0.55)'
  ctx.fillRect(0, 54, width, 3)
  ctx.fillRect(0, height - 57, width, 3)
  ctx.fillStyle = 'rgba(255,255,255,0.08)'
  ctx.fillRect(0, 66, width, 1)
  ctx.fillRect(0, height - 67, width, 1)

  const drawVertical = (text: string, x: number, y: number, font: string, color: string, spacing = 0) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-Math.PI / 2)
    ctx.font = font
    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }

  // Front face sits around u = 0.25 (facing the camera at rest).
  const front = width * 0.25
  drawVertical('Li-ion', front - 110, height / 2, "600 190px 'Sora Variable', sans-serif", '#f2f5f6', -4)
  drawVertical('SECONDLIFE IQ  RESEARCH CELL', front + 20, height / 2, "500 46px 'Geist Variable', sans-serif", 'rgba(242,245,246,0.72)', 10)
  drawVertical('INR18650   3.7 V   2.0 Ah', front + 85, height / 2, "400 36px 'Geist Mono Variable', monospace", 'rgba(139,154,163,0.9)', 4)

  // Back face specification block.
  const back = width * 0.75
  drawVertical('ILLUSTRATIVE MODEL', back, height / 2, "500 30px 'Geist Mono Variable', monospace", 'rgba(139,154,163,0.7)', 8)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  return texture
}
