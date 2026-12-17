import type { SignatureImage } from './types'

/*
 * Signature images. A drawn signature and an uploaded one end up the same
 * way: a PNG with a transparent background, trimmed to the ink and
 * re-encoded here, so whatever the file held beyond its pixels (metadata,
 * unusual chunks) never reaches the saved PDF.
 */

/** Longest side of a signature image, in pixels: sharp in print, small in the file. */
const MAX_SIDE = 1600
/** Pixels at or under this alpha count as background when trimming. */
const ALPHA_THRESHOLD = 8
/** Uploaded images larger than this many pixels are refused before decoding them fully. */
const MAX_UPLOAD_PIXELS = 40_000_000

export interface StrokePoint {
  x: number
  y: number
  /** Line width in CSS pixels at this point. */
  width: number
}

export type Stroke = StrokePoint[]

export class SignatureImageError extends Error {
  readonly reason: 'unreadable' | 'empty'

  constructor(reason: 'unreadable' | 'empty') {
    super(reason)
    this.reason = reason
  }
}

/**
 * Draws strokes smoothly: each segment is a curve through the midpoints of
 * the points, with the width of its control point.
 */
export function drawStrokes(
  context: CanvasRenderingContext2D,
  strokes: readonly Stroke[],
  color: string,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
) {
  context.save()
  context.setTransform(scale, 0, 0, scale, -offsetX * scale, -offsetY * scale)
  context.strokeStyle = color
  context.fillStyle = color
  context.lineCap = 'round'
  context.lineJoin = 'round'
  for (const stroke of strokes) {
    if (stroke.length === 1) {
      const [dot] = stroke
      context.beginPath()
      context.arc(dot.x, dot.y, dot.width / 2, 0, Math.PI * 2)
      context.fill()
      continue
    }
    for (let i = 1; i < stroke.length; i++) {
      const previous = stroke[i - 1]
      const current = stroke[i]
      const next = stroke[i + 1]
      const start = i === 1 ? previous : midpoint(previous, current)
      const end = next ? midpoint(current, next) : current
      context.beginPath()
      context.lineWidth = current.width
      context.moveTo(start.x, start.y)
      context.quadraticCurveTo(current.x, current.y, end.x, end.y)
      context.stroke()
    }
  }
  context.restore()
}

function midpoint(a: StrokePoint, b: StrokePoint) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/** The strokes as a signature image, trimmed to the ink. Null when nothing is drawn. */
export function strokesToSignature(strokes: readonly Stroke[], color: string): SignatureImage | null {
  const points = strokes.flat()
  if (points.length === 0) return null
  const pad = Math.max(...points.map((p) => p.width)) + 2
  const left = Math.min(...points.map((p) => p.x)) - pad
  const top = Math.min(...points.map((p) => p.y)) - pad
  const width = Math.max(...points.map((p) => p.x)) + pad - left
  const height = Math.max(...points.map((p) => p.y)) + pad - top
  // Three times the screen size, for print, within MAX_SIDE.
  const scale = Math.min(3, MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const context = canvas.getContext('2d')
  if (!context) return null
  drawStrokes(context, strokes, color, scale, left, top)
  return fromCanvas(canvas)
}

/** An uploaded PNG as a signature image, trimmed to its visible pixels. */
export async function imageFileToSignature(file: File): Promise<SignatureImage> {
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (!PNG.every((byte, i) => head[i] === byte)) throw new SignatureImageError('unreadable')

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new SignatureImageError('unreadable')
  }
  try {
    if (bitmap.width * bitmap.height > MAX_UPLOAD_PIXELS) throw new SignatureImageError('unreadable')
    // Work at no more than MAX_SIDE, then cut away the transparent margins.
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const full = document.createElement('canvas')
    full.width = Math.max(1, Math.round(bitmap.width * scale))
    full.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = full.getContext('2d', { willReadFrequently: true })
    if (!context) throw new SignatureImageError('unreadable')
    context.drawImage(bitmap, 0, 0, full.width, full.height)

    const box = inkBox(context.getImageData(0, 0, full.width, full.height))
    if (!box) throw new SignatureImageError('empty')
    const trimmed = document.createElement('canvas')
    trimmed.width = box.width
    trimmed.height = box.height
    trimmed.getContext('2d')?.drawImage(full, box.left, box.top, box.width, box.height, 0, 0, box.width, box.height)
    return fromCanvas(trimmed)
  } finally {
    bitmap.close()
  }
}

/** The smallest box holding every pixel that isn't transparent, with a pixel to spare. */
function inkBox({ data, width, height }: ImageData) {
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= ALPHA_THRESHOLD) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  if (right < 0) return null
  left = Math.max(0, left - 1)
  top = Math.max(0, top - 1)
  right = Math.min(width - 1, right + 1)
  bottom = Math.min(height - 1, bottom + 1)
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

function fromCanvas(canvas: HTMLCanvasElement): SignatureImage {
  const url = canvas.toDataURL('image/png')
  const binary = atob(url.slice(url.indexOf(',') + 1))
  const png = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return { png, url, width: canvas.width, height: canvas.height }
}
