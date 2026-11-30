// Procedural drawing for the single 288×144 image container: crosshairs,
// reticles and power effects. Black = pixel off; white = brightest green.
import type { FxKind } from './data'

export const IMG_W = 288
export const IMG_H = 144
const CX = IMG_W / 2
const CY = IMG_H / 2

const BRIGHT = '#ffffff'
const MID = '#a0a0a0'
const DIM = '#555555'

export function makeCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = IMG_W
  canvas.height = IMG_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2d canvas unavailable')
  return { canvas, ctx }
}

export function clear(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, IMG_W, IMG_H)
}

export async function canvasToPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'),
  )
  return new Uint8Array(await blob.arrayBuffer())
}

// ── random ────────────────────────────────────────────────────────────
export type Rng = () => number
export function rng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const between = (r: Rng, a: number, b: number) => a + (b - a) * r()

// ── primitives ────────────────────────────────────────────────────────
function stroke(ctx: CanvasRenderingContext2D, color: string, w: number): void {
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}
function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
}
function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill = false): void {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2)
  if (fill) ctx.fill(); else ctx.stroke()
}
function jagged(ctx: CanvasRenderingContext2D, r: Rng, x0: number, y0: number, x1: number, y1: number, segs: number, amp: number): [number, number][] {
  const pts: [number, number][] = [[x0, y0]]
  const dx = x1 - x0, dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len, ny = dx / len
  for (let i = 1; i < segs; i++) {
    const t = i / segs
    const o = between(r, -amp, amp)
    pts.push([x0 + dx * t + nx * o, y0 + dy * t + ny * o])
  }
  pts.push([x1, y1])
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
  return pts
}
function burst(ctx: CanvasRenderingContext2D, r: Rng, x: number, y: number, n: number, r0: number, r1: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + between(r, -0.2, 0.2)
    const rr = between(r, r1 * 0.6, r1)
    line(ctx, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
}
function sparks(ctx: CanvasRenderingContext2D, r: Rng, n: number, spread: number, size = 1.5): void {
  ctx.fillStyle = ctx.strokeStyle as string
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = between(r, spread * 0.3, spread)
    circle(ctx, CX + Math.cos(a) * d * 1.6, CY + Math.sin(a) * d, size, true)
  }
}
function plusSign(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  line(ctx, x - s, y, x + s, y); line(ctx, x, y - s, x, y + s)
}
function arrowShape(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, head = 8): void {
  line(ctx, x0, y0, x1, y1)
  const a = Math.atan2(y1 - y0, x1 - x0)
  line(ctx, x1, y1, x1 - Math.cos(a - 0.45) * head, y1 - Math.sin(a - 0.45) * head)
  line(ctx, x1, y1, x1 - Math.cos(a + 0.45) * head, y1 - Math.sin(a + 0.45) * head)
  // fletching
  line(ctx, x0, y0, x0 - Math.cos(a - 0.6) * 6, y0 - Math.sin(a - 0.6) * 6)
  line(ctx, x0, y0, x0 - Math.cos(a + 0.6) * 6, y0 - Math.sin(a + 0.6) * 6)
}

// ── crosshairs (FPS) ──────────────────────────────────────────────────
/** spread: extra gap in px while firing. */
export function drawCrosshair(ctx: CanvasRenderingContext2D, style: number, size = 1, spread = 0, color = BRIGHT): void {
  const s = size
  stroke(ctx, color, Math.max(2, 3 * s))
  ctx.fillStyle = color
  const g = 6 * s + spread, L = 12 * s
  switch (style) {
    case 1: // classic
      line(ctx, CX, CY - g - L, CX, CY - g); line(ctx, CX, CY + g, CX, CY + g + L)
      line(ctx, CX - g - L, CY, CX - g, CY); line(ctx, CX + g, CY, CX + g + L, CY)
      break
    case 2: // dot
      circle(ctx, CX, CY, 3.5 * s + spread * 0.2, true)
      break
    case 3: // ring + dot
      ctx.lineWidth = Math.max(2, 2.5 * s)
      circle(ctx, CX, CY, 18 * s + spread)
      circle(ctx, CX, CY, 2.5 * s, true)
      break
    case 4: // T
      line(ctx, CX, CY + g, CX, CY + g + L)
      line(ctx, CX - g - L, CY, CX - g, CY); line(ctx, CX + g, CY, CX + g + L, CY)
      break
    case 5: // chevron
      ctx.beginPath()
      ctx.moveTo(CX - 14 * s - spread, CY + 10 * s + spread * 0.5)
      ctx.lineTo(CX, CY - 4 * s)
      ctx.lineTo(CX + 14 * s + spread, CY + 10 * s + spread * 0.5)
      ctx.stroke()
      break
    case 6: { // chunky retro plus
      const t = 5 * s, h = 10 * s + spread * 0.5
      ctx.fillRect(CX - t / 2, CY - h, t, h * 2)
      ctx.fillRect(CX - h, CY - t / 2, h * 2, t)
      break
    }
    case 7: { // sniper with mil dots
      ctx.lineWidth = Math.max(1.5, 1.5 * s)
      const gg = 5 + spread
      line(ctx, CX, 4, CX, CY - gg); line(ctx, CX, CY + gg, CX, IMG_H - 4)
      line(ctx, CX - 110, CY, CX - gg, CY); line(ctx, CX + gg, CY, CX + 110, CY)
      for (let i = 1; i <= 3; i++) {
        circle(ctx, CX, CY + i * 12, 1.8, true)
        circle(ctx, CX + i * 18, CY, 1.8, true)
        circle(ctx, CX - i * 18, CY, 1.8, true)
      }
      break
    }
    case 8: { // brackets
      const b = 20 * s + spread, k = 8 * s
      ctx.beginPath()
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        ctx.moveTo(CX + sx * b, CY + sy * (b - k))
        ctx.lineTo(CX + sx * b, CY + sy * b)
        ctx.lineTo(CX + sx * (b - k), CY + sy * b)
      }
      ctx.stroke()
      circle(ctx, CX, CY, 2.2 * s, true)
      break
    }
  }
}

export function drawHitmarker(ctx: CanvasRenderingContext2D, big = false): void {
  stroke(ctx, BRIGHT, 2.5)
  const a = big ? 10 : 7, b = big ? 22 : 16
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) line(ctx, CX + sx * a, CY + sy * a, CX + sx * b, CY + sy * b)
}

export function drawMuzzleFlash(ctx: CanvasRenderingContext2D, r: Rng): void {
  stroke(ctx, MID, 2)
  const x = IMG_W - 26, y = IMG_H - 14
  burst(ctx, r, x, y, 9, 4, 20)
  ctx.fillStyle = BRIGHT
  circle(ctx, x, y, 5, true)
}

// ── RPG reticles ──────────────────────────────────────────────────────
export function drawReticle(ctx: CanvasRenderingContext2D, kind: 'ring' | 'dot' | 'plus', color = BRIGHT): void {
  stroke(ctx, color, 2.5)
  ctx.fillStyle = color
  if (kind === 'ring') {
    circle(ctx, CX, CY, 12)
    line(ctx, CX, CY - 20, CX, CY - 15); line(ctx, CX, CY + 15, CX, CY + 20)
    line(ctx, CX - 20, CY, CX - 15, CY); line(ctx, CX + 15, CY, CX + 20, CY)
  } else if (kind === 'dot') {
    circle(ctx, CX, CY, 3.5, true)
  } else {
    line(ctx, CX, CY - 9, CX, CY + 9); line(ctx, CX - 9, CY, CX + 9, CY)
  }
}

// ── power effects ─────────────────────────────────────────────────────
/** phase 0 = wind-up, 1 = impact, 2 = fade. */
export function drawEffect(ctx: CanvasRenderingContext2D, fx: FxKind, phase: 0 | 1 | 2, seed: number): void {
  const r = rng(seed)
  const col = phase === 2 ? DIM : BRIGHT
  const sub = phase === 2 ? '#333333' : MID
  stroke(ctx, col, 2.5)
  ctx.fillStyle = col

  if (phase === 0) {
    // Wind-up: energy gathering at the hands (bottom corners) or the target.
    const fromHands = ['bolt', 'fireball', 'frost', 'arcane', 'drain', 'spear', 'curse', 'arrow', 'multi', 'hawk', 'blink'].includes(fx)
    if (fromHands) {
      for (const x of [22, IMG_W - 22]) {
        stroke(ctx, MID, 2); burst(ctx, r, x, IMG_H - 10, 7, 3, 12)
        ctx.fillStyle = BRIGHT; circle(ctx, x, IMG_H - 10, 3, true)
      }
    } else {
      stroke(ctx, MID, 2); circle(ctx, CX, CY, between(r, 6, 10))
      sparks(ctx, r, 10, 26, 1.2)
    }
    return
  }

  switch (fx) {
    case 'bolt': {
      for (const sx of [14, IMG_W - 14]) {
        stroke(ctx, col, phase === 1 ? 3 : 2)
        const pts = jagged(ctx, r, sx, IMG_H - 4, CX + between(r, -4, 4), CY, 9, 12)
        stroke(ctx, sub, 1.5)
        for (let k = 0; k < 2; k++) {
          const [bx, by] = pts[2 + Math.floor(r() * (pts.length - 4))]
          jagged(ctx, r, bx, by, bx + between(r, -40, 40), by - between(r, 10, 35), 4, 6)
        }
      }
      stroke(ctx, col, 2); burst(ctx, r, CX, CY, 10, 6, 22)
      break
    }
    case 'fireball': {
      ctx.fillStyle = sub; circle(ctx, CX, CY, 16 + r() * 4, true)
      ctx.fillStyle = col; circle(ctx, CX, CY, 8, true)
      for (let i = 0; i < 9; i++) {
        const a = between(r, Math.PI * 0.9, Math.PI * 2.1)
        const d = between(r, 26, 44)
        ctx.beginPath()
        ctx.moveTo(CX + Math.cos(a) * 16, CY + Math.sin(a) * 14)
        ctx.quadraticCurveTo(CX + Math.cos(a + 0.4) * d, CY + Math.sin(a + 0.4) * d * 0.7, CX + Math.cos(a) * d * 1.2, CY + Math.sin(a) * d * 0.8)
        ctx.stroke()
      }
      sparks(ctx, r, 14, 60)
      break
    }
    case 'frost': {
      const n = 7 + Math.floor(r() * 4)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + between(r, -0.15, 0.15)
        const d0 = 10, d1 = between(r, 34, 62), w = between(r, 0.08, 0.16)
        ctx.beginPath()
        ctx.moveTo(CX + Math.cos(a - w) * d0 * 1.4, CY + Math.sin(a - w) * d0)
        ctx.lineTo(CX + Math.cos(a) * d1 * 1.4, CY + Math.sin(a) * d1)
        ctx.lineTo(CX + Math.cos(a + w) * d0 * 1.4, CY + Math.sin(a + w) * d0)
        ctx.closePath(); ctx.stroke()
      }
      ctx.beginPath()
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2
        ctx.lineTo(CX + Math.cos(a) * 9, CY + Math.sin(a) * 9)
      }
      ctx.stroke()
      break
    }
    case 'arcane': {
      circle(ctx, CX, CY, 50); stroke(ctx, sub, 1.5); circle(ctx, CX, CY, 38)
      stroke(ctx, col, 2)
      const k = 3 + Math.floor(r() * 3), rot = r() * Math.PI
      for (const off of [0, Math.PI / k]) {
        ctx.beginPath()
        for (let i = 0; i <= k; i++) {
          const a = rot + off + (i / k) * Math.PI * 2
          ctx.lineTo(CX + Math.cos(a) * 38, CY + Math.sin(a) * 38)
        }
        ctx.stroke()
      }
      for (let i = 0; i < 8; i++) { const a = r() * Math.PI * 2; circle(ctx, CX + Math.cos(a) * 50, CY + Math.sin(a) * 50, 2, true) }
      break
    }
    case 'blink': {
      for (let i = 0; i < 4; i++) {
        stroke(ctx, i === 3 ? col : sub, i === 3 ? 2.5 : 1.5)
        circle(ctx, 50 + i * 55 + between(r, -4, 4), CY + between(r, -6, 6), 12)
      }
      stroke(ctx, col, 2); arrowShape(ctx, 40, CY + 28, 250, CY + 28, 10)
      break
    }
    case 'holy':
    case 'beam': {
      const w = fx === 'beam' ? 18 : 8
      ctx.fillStyle = sub; ctx.fillRect(CX - w / 2, 0, w, CY)
      stroke(ctx, col, 2)
      for (let i = 0; i < 6; i++) { const x = CX + between(r, -40, 40); line(ctx, x, 0, CX + (x - CX) * 0.2, CY - 6) }
      plusSign(ctx, CX, CY, 14)
      burst(ctx, r, CX, CY, 12, 18, 34)
      break
    }
    case 'ground': {
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(CX, IMG_H - 26, 50 + i * 30, 10 + i * 6, 0, 0, Math.PI * 2); ctx.stroke() }
      stroke(ctx, sub, 2)
      for (let i = 0; i < 12; i++) { const x = CX + between(r, -120, 120), h = between(r, 15, 60); line(ctx, x, IMG_H - 24, x, IMG_H - 24 - h) }
      stroke(ctx, col, 2); plusSign(ctx, CX, IMG_H - 50, 10)
      break
    }
    case 'shield':
    case 'sanctuary': {
      ctx.beginPath(); ctx.arc(CX, IMG_H, 110, Math.PI, 0); ctx.stroke()
      stroke(ctx, sub, 1.5)
      for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; line(ctx, CX, IMG_H, CX + Math.cos(a) * 110, IMG_H + Math.sin(a) * 110) }
      ctx.beginPath(); ctx.arc(CX, IMG_H, 70, Math.PI, 0); ctx.stroke()
      stroke(ctx, col, 3)
      if (fx === 'sanctuary') plusSign(ctx, CX, 40, 12)
      sparks(ctx, r, 10, 70)
      break
    }
    case 'plus':
    case 'renew': {
      const n = fx === 'renew' ? 8 : 10
      for (let i = 0; i < n; i++) {
        const x = fx === 'renew' ? CX + Math.cos((i / n) * Math.PI * 2) * 60 : CX + between(r, -110, 110)
        const y = fx === 'renew' ? CY + Math.sin((i / n) * Math.PI * 2) * 40 : between(r, 20, IMG_H - 15)
        stroke(ctx, r() > 0.4 ? col : sub, 2.5); plusSign(ctx, x, y, between(r, 4, 9))
      }
      if (fx === 'renew') { stroke(ctx, sub, 1.5); ctx.beginPath(); ctx.ellipse(CX, CY, 60, 40, 0, 0, Math.PI * 2); ctx.stroke() }
      stroke(ctx, col, 3); plusSign(ctx, CX, CY, 14)
      break
    }
    case 'impact':
    case 'corpse': {
      burst(ctx, r, CX, CY, 14, 10, 46)
      stroke(ctx, sub, 2); circle(ctx, CX, CY, 24)
      if (fx === 'corpse') { stroke(ctx, col, 2); sparks(ctx, r, 26, 70, 2.2) }
      else { ctx.fillStyle = col; circle(ctx, CX, CY, 7, true) }
      break
    }
    case 'slash': {
      for (let i = 0; i < 4; i++) {
        stroke(ctx, i % 2 ? sub : col, 2.5)
        const rad = 30 + i * 14, a0 = r() * Math.PI * 2
        ctx.beginPath(); ctx.ellipse(CX, CY, rad * 1.8, rad * 0.6, between(r, -0.3, 0.3), a0, a0 + between(r, 2, 3.5)); ctx.stroke()
      }
      break
    }
    case 'shout': {
      for (let i = 0; i < 4; i++) { stroke(ctx, i % 2 ? sub : col, 2); ctx.beginPath(); ctx.arc(CX, IMG_H + 10, 40 + i * 26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke() }
      ctx.fillStyle = col; ctx.fillRect(CX - 3, 18, 6, 26); circle(ctx, CX, 52, 3.5, true)
      break
    }
    case 'speed': {
      for (let i = 0; i < 16; i++) {
        const y = between(r, 8, IMG_H - 8), x0 = r() > 0.5 ? between(r, 0, 60) : between(r, IMG_W - 60, IMG_W)
        stroke(ctx, r() > 0.5 ? col : sub, 2)
        line(ctx, x0, y, x0 + (CX - x0) * between(r, 0.3, 0.6), y + (CY - y) * between(r, 0.3, 0.6))
      }
      burst(ctx, r, CX, CY, 8, 4, 16)
      break
    }
    case 'wall': {
      ctx.beginPath()
      ctx.moveTo(CX - 40, 14); ctx.lineTo(CX + 40, 14); ctx.lineTo(CX + 40, 80)
      ctx.quadraticCurveTo(CX + 36, 120, CX, 136); ctx.quadraticCurveTo(CX - 36, 120, CX - 40, 80); ctx.closePath(); ctx.stroke()
      stroke(ctx, sub, 2); line(ctx, CX, 22, CX, 124); line(ctx, CX - 32, 62, CX + 32, 62)
      stroke(ctx, col, 2); burst(ctx, r, CX, CY, 10, 60, 80)
      break
    }
    case 'spear': {
      const x0 = IMG_W - 20, y0 = IMG_H - 8
      stroke(ctx, col, 4); line(ctx, x0, y0, CX, CY)
      stroke(ctx, sub, 2)
      for (let t = 0.15; t < 0.9; t += 0.12) {
        const x = x0 + (CX - x0) * t, y = y0 + (CY - y0) * t
        line(ctx, x - 5, y - 6, x + 5, y + 6)
      }
      stroke(ctx, col, 2.5); arrowShape(ctx, CX + 20, CY + 12, CX - 6, CY - 3, 14)
      burst(ctx, r, CX - 6, CY - 3, 7, 6, 18)
      break
    }
    case 'drain': {
      ctx.beginPath()
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        // From the target (center) down toward the player, wavering.
        const y = CY + t * (IMG_H - CY)
        ctx.lineTo(CX + Math.sin(t * 14 + r() * 0.5) * 14 * (1 - t * 0.5), y)
      }
      ctx.stroke()
      stroke(ctx, sub, 2); sparks(ctx, r, 12, 40, 1.8)
      stroke(ctx, col, 2); circle(ctx, CX, CY, 10)
      break
    }
    case 'curse': {
      ctx.beginPath()
      const turns = 3 + r()
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, a = t * Math.PI * 2 * turns
        ctx.lineTo(CX + Math.cos(a) * t * 60, CY + Math.sin(a) * t * 40)
      }
      ctx.stroke()
      stroke(ctx, sub, 1.5)
      for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2; circle(ctx, CX + Math.cos(a) * 80, CY + Math.sin(a) * 50, between(r, 3, 6)) }
      break
    }
    case 'raise': {
      for (let i = 0; i < 5; i++) {
        const x = 40 + i * 52 + between(r, -10, 10), h = between(r, 30, 70), base = IMG_H - 4
        stroke(ctx, i % 2 ? sub : col, 2.5)
        line(ctx, x, base, x, base - h)
        for (let f = -1; f <= 1; f++) line(ctx, x, base - h, x + f * 7, base - h - 10)
        line(ctx, x - 8, base - h * 0.5, x + 8, base - h * 0.5)
      }
      stroke(ctx, col, 2); line(ctx, 10, IMG_H - 4, IMG_W - 10, IMG_H - 4)
      break
    }
    case 'rays': {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2
        stroke(ctx, i % 2 ? sub : col, 2)
        line(ctx, CX + Math.cos(a) * 14, CY + Math.sin(a) * 12, CX + Math.cos(a) * 130, CY + Math.sin(a) * 80)
      }
      ctx.fillStyle = col; circle(ctx, CX, CY, 10, true)
      break
    }
    case 'arrow': {
      stroke(ctx, sub, 1.5)
      for (let i = 0; i < 5; i++) line(ctx, CX + 30 + i * 18, CY + 40 + i * 6, CX + 50 + i * 18, CY + 44 + i * 6)
      stroke(ctx, col, 3); arrowShape(ctx, IMG_W - 30, IMG_H - 10, CX + 3, CY + 2, 12)
      burst(ctx, r, CX, CY, 8, 4, 14)
      break
    }
    case 'multi': {
      for (const off of [-50, 0, 50]) {
        const tx = CX + off + between(r, -6, 6), ty = CY + between(r, -8, 8)
        stroke(ctx, col, 2.5); arrowShape(ctx, CX + off * 0.3, IMG_H - 4, tx, ty, 10)
      }
      break
    }
    case 'trap': {
      ctx.beginPath()
      for (let i = 0; i <= 12; i++) ctx.lineTo(CX - 70 + i * (140 / 12), CY + 30 + (i % 2 ? -18 : 0))
      ctx.stroke()
      ctx.beginPath()
      for (let i = 0; i <= 12; i++) ctx.lineTo(CX - 70 + i * (140 / 12), CY + 34 + (i % 2 ? 18 : 0))
      ctx.stroke()
      stroke(ctx, sub, 2); ctx.beginPath(); ctx.ellipse(CX, CY + 32, 80, 22, 0, 0, Math.PI * 2); ctx.stroke()
      break
    }
    case 'volley': {
      for (let i = 0; i < 18; i++) {
        const x = CX + between(r, -120, 120), y = between(r, 10, IMG_H - 20)
        stroke(ctx, r() > 0.4 ? col : sub, 2)
        arrowShape(ctx, x - 10, y - 22, x, y, 6)
      }
      break
    }
    case 'hawk': {
      const x = CX + between(r, -20, 20), y = CY - 10
      stroke(ctx, col, 3)
      ctx.beginPath(); ctx.moveTo(x - 46, y - 14); ctx.quadraticCurveTo(x - 20, y - 22, x, y + 6); ctx.quadraticCurveTo(x + 20, y - 22, x + 46, y - 14); ctx.stroke()
      stroke(ctx, sub, 1.5)
      for (let i = 1; i <= 4; i++) line(ctx, x - 10 * i - 20, y + 14 + i * 8, x - 10 * i, y + 20 + i * 8)
      break
    }
  }
}
