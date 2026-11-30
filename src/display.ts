// Two render targets for the same HUD description:
//  • GlassesDisplay — Even Hub containers on the G2 (diffed, serialized)
//  • PreviewDisplay — a 576×288 canvas on the phone that mimics the glasses
import {
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  type EvenAppBridge,
} from '@evenrealities/even_hub_sdk'
import { IMG_H, IMG_W } from './draw'

export const SCREEN_W = 576
export const SCREEN_H = 288

export interface Box {
  id: number // 3..9 (1 = input capture, 2 = image)
  name: string // ≤16 chars
  x: number
  y: number
  w: number
  h: number
  content: string
  color: 0 | 1 | 2 | 3 | 4 // text brightness
  border?: number // 0–5
  borderColor?: number // 0–15
  radius?: number // 0–10
  pad?: number // 0–32
}

export interface Layout {
  key: string // structural identity; a change forces a page rebuild
  boxes: Box[]
  image: { x: number; y: number }
}

export interface Display {
  apply(layout: Layout): void
  image(canvas: HTMLCanvasElement, png: () => Promise<Uint8Array>): void
}

const CAPTURE_ID = 1
const IMAGE_ID = 2

// ── glasses ───────────────────────────────────────────────────────────
export class GlassesDisplay implements Display {
  private created = false
  private key = ''
  private sent = new Map<number, { content: string; color: number }>()
  private layout: Layout | null = null
  private rebuildPending = false
  private textPending = new Map<number, Box>()
  private imagePending: (() => Promise<Uint8Array>) | null = null
  private lastImage: (() => Promise<Uint8Array>) | null = null
  private working = false

  constructor(private bridge: EvenAppBridge) {}

  apply(layout: Layout): void {
    this.layout = layout
    if (layout.key !== this.key) {
      this.key = layout.key
      this.rebuildPending = true
      this.textPending.clear()
    } else if (!this.rebuildPending) {
      for (const b of layout.boxes) {
        const prev = this.sent.get(b.id)
        if (!prev || prev.content !== b.content || prev.color !== b.color) this.textPending.set(b.id, b)
      }
    }
    void this.work()
  }

  image(_canvas: HTMLCanvasElement, png: () => Promise<Uint8Array>): void {
    this.imagePending = png
    this.lastImage = png
    void this.work()
  }

  /** Re-send everything (e.g. after returning to foreground). */
  refresh(): void {
    this.rebuildPending = true
    if (this.lastImage) this.imagePending = this.lastImage
    void this.work()
  }

  private async work(): Promise<void> {
    if (this.working) return
    this.working = true
    try {
      for (;;) {
        if (this.rebuildPending && this.layout) {
          this.rebuildPending = false
          await this.rebuild(this.layout)
          if (this.lastImage) this.imagePending = this.lastImage
          continue
        }
        if (!this.created) break
        const next = this.textPending.values().next()
        if (!next.done) {
          const b = next.value
          this.textPending.delete(b.id)
          const ok = await this.bridge.textContainerUpgrade(new TextContainerUpgrade({
            containerID: b.id, containerName: b.name, content: b.content || ' ', textColor: b.color,
          }))
          if (ok) this.sent.set(b.id, { content: b.content, color: b.color })
          continue
        }
        if (this.imagePending) {
          const make = this.imagePending
          this.imagePending = null
          try {
            const bytes = await make()
            await this.bridge.updateImageRawData(new ImageRawDataUpdate({ containerID: IMAGE_ID, containerName: 'fx', imageData: Array.from(bytes) }))
          } catch (e) {
            console.warn('image send failed', e)
          }
          continue
        }
        break
      }
    } finally {
      this.working = false
    }
  }

  private async rebuild(layout: Layout): Promise<void> {
    const textObject = [
      new TextContainerProperty({
        xPosition: 0, yPosition: 0, width: SCREEN_W, height: SCREEN_H,
        containerID: CAPTURE_ID, containerName: 'input', content: ' ',
        isEventCapture: 1, zOrderIndex: 1, borderWidth: 0, paddingLength: 0,
      }),
      ...layout.boxes.map((b, i) => new TextContainerProperty({
        xPosition: b.x, yPosition: b.y, width: b.w, height: b.h,
        containerID: b.id, containerName: b.name, content: b.content || ' ',
        textColor: b.color, isEventCapture: 0, zOrderIndex: 3 + i,
        borderWidth: b.border ?? 0, borderColor: b.borderColor ?? 0,
        borderRadius: b.radius ?? 0, paddingLength: b.pad ?? 0,
      })),
    ]
    const imageObject = [new ImageContainerProperty({
      xPosition: layout.image.x, yPosition: layout.image.y, width: IMG_W, height: IMG_H,
      containerID: IMAGE_ID, containerName: 'fx', zOrderIndex: 2,
    })]
    const containerTotalNum = textObject.length + imageObject.length
    let ok: boolean
    if (!this.created) {
      const res = await this.bridge.createStartUpPageContainer(new CreateStartUpPageContainer({ containerTotalNum, textObject, imageObject }))
      ok = res === StartUpPageCreateResult.success
      if (ok) this.created = true
      else console.warn('createStartUpPageContainer failed', res)
    } else {
      ok = await this.bridge.rebuildPageContainer(new RebuildPageContainer({ containerTotalNum, textObject, imageObject }))
      if (!ok) console.warn('rebuildPageContainer failed')
    }
    this.sent.clear()
    if (ok) for (const b of layout.boxes) this.sent.set(b.id, { content: b.content, color: b.color })
  }
}

// ── phone-side preview ────────────────────────────────────────────────
const TEXT_LEVEL = ['#164a24', '#2a7a40', '#3fa85a', '#5cd47a', '#86ff9f']
const borderShade = (lvl: number) => {
  const t = Math.max(0, Math.min(15, lvl)) / 15
  return `rgb(${Math.round(20 + 114 * t)}, ${Math.round(60 + 195 * t)}, ${Math.round(30 + 129 * t)})`
}

export class PreviewDisplay implements Display {
  private layout: Layout | null = null
  private img: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private raf = 0

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = SCREEN_W
    canvas.height = SCREEN_H
    this.ctx = canvas.getContext('2d')!
    this.img = document.createElement('canvas')
    this.img.width = IMG_W
    this.img.height = IMG_H
  }

  apply(layout: Layout): void {
    this.layout = layout
    this.schedule()
  }

  image(canvas: HTMLCanvasElement): void {
    const c = this.img.getContext('2d')!
    c.drawImage(canvas, 0, 0)
    this.schedule()
  }

  private schedule(): void {
    if (this.raf) return
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw() })
  }

  private draw(): void {
    const { ctx } = this
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H)
    if (!this.layout) return
    // Image: map greyscale → green, black stays off.
    ctx.save()
    ctx.drawImage(this.img, this.layout.image.x, this.layout.image.y)
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = '#7dff9b'
    ctx.fillRect(this.layout.image.x, this.layout.image.y, IMG_W, IMG_H)
    ctx.restore()

    ctx.textBaseline = 'top'
    ctx.font = '500 19px Inter, system-ui, sans-serif'
    const lineH = 26
    for (const b of this.layout.boxes) {
      if (b.border) {
        ctx.strokeStyle = borderShade(b.borderColor ?? 8)
        ctx.lineWidth = b.border
        const r = b.radius ?? 0
        ctx.beginPath()
        ctx.roundRect(b.x + b.border / 2, b.y + b.border / 2, b.w - b.border, b.h - b.border, r)
        ctx.stroke()
      }
      ctx.save()
      ctx.beginPath(); ctx.rect(b.x, b.y, b.w, b.h); ctx.clip()
      ctx.fillStyle = TEXT_LEVEL[b.color]
      const pad = (b.pad ?? 0) + (b.border ?? 0) + 2
      b.content.split('\n').forEach((ln, i) => ctx.fillText(ln, b.x + pad, b.y + pad + i * lineH))
      ctx.restore()
    }
  }
}
