// Game state, input handling, timers and image sequencing.
import { FPS_STYLES, classById, powerById, type Power } from './data'
import { canvasToPng, clear, drawCrosshair, drawEffect, drawHitmarker, drawMuzzleFlash, drawReticle, makeCanvas, rng } from './draw'
import type { Display } from './display'
import { buildLayout, type View } from './layouts'
import { saveProgress, saveSettings, type Progress, type Settings } from './settings'
import type { Sources } from './sources'

export type Gesture = 'tap' | 'double' | 'up' | 'down' | 'long'
export type InputSource = 'right' | 'left' | 'ring' | 'unknown'

interface Frame { draw: (ctx: CanvasRenderingContext2D) => void; holdMs: number }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

export class Game {
  private displays: Display[] = []
  private img = makeCanvas()
  private fxToken = 0
  private progressDirty = false

  // FPS
  private ammo = 0
  private reserve = 0
  private reloadStart = 0
  private reloadUntil = 0
  private kills = 0
  private feed: { text: string; until: number }[] = []
  private alive = 64
  private nextAliveDrop = Date.now() + 20000

  // RPG
  private cooldownUntil: Record<string, number> = {}
  private active: 0 | 1 = 0

  onSettingsChanged: (s: Settings) => void = () => {}
  onExitRequested: () => void = () => {}

  constructor(public settings: Settings, private progress: Progress, private sources: Sources) {
    this.resetWeapon()
    setInterval(() => this.tick(), 250)
    setInterval(() => {
      if (this.progressDirty) { this.progressDirty = false; void saveProgress(this.progress) }
    }, 10000)
  }

  addDisplay(d: Display): void {
    this.displays.push(d)
    this.render()
    void this.showBase()
  }

  /** Apply new settings coming from the phone UI or a glasses gesture. */
  setSettings(s: Settings, fromUi = false): void {
    const prev = this.settings
    this.settings = s
    if (prev.fpsStyle !== s.fpsStyle) this.resetWeapon()
    void saveSettings(s)
    if (!fromUi) this.onSettingsChanged(s)
    this.render()
    void this.showBase()
  }

  // ── input ───────────────────────────────────────────────────────────
  input(g: Gesture, src: InputSource): void {
    if (g === 'double') { this.onExitRequested(); return }
    if (g === 'long') {
      this.setSettings({ ...this.settings, mode: this.settings.mode === 'fps' ? 'rpg' : 'fps' })
      return
    }
    if (this.settings.mode === 'fps') {
      if (g === 'tap') this.fire()
      else if (g === 'up') this.setSettings({ ...this.settings, crosshair: (this.settings.crosshair % 8) + 1 })
      else if (g === 'down') this.startReload()
    } else {
      if (g === 'up' || g === 'down') {
        this.active = this.active === 0 ? 1 : 0
        this.render()
      } else if (g === 'tap') {
        this.cast(this.slotFor(src))
      }
    }
  }

  private slotFor(src: InputSource): 0 | 1 | null {
    switch (this.settings.mapping) {
      case 'split': return src === 'ring' ? 1 : 0
      case 'temples': return src === 'right' ? 0 : src === 'left' ? 1 : this.active
      case 'active': return this.active
      case 'random': {
        const ready = ([0, 1] as const).filter(i => this.remaining(this.slotPower(i)) <= 0)
        return ready.length ? ready[Math.floor(Math.random() * ready.length)] : null
      }
    }
  }

  // ── FPS ─────────────────────────────────────────────────────────────
  private weapon() { return FPS_STYLES[this.settings.fpsStyle].weapon }

  private resetWeapon(): void {
    const w = this.weapon()
    this.ammo = w.mag
    this.reserve = w.reserve
    this.reloadUntil = 0
  }

  private startReload(): void {
    const w = this.weapon()
    if (this.reloadUntil || this.ammo >= w.mag) return
    if (this.reserve <= 0) this.reserve = w.reserve // ammo crate
    this.reloadStart = Date.now()
    this.reloadUntil = this.reloadStart + w.reloadMs
    this.render()
  }

  private fire(): void {
    if (this.reloadUntil) return
    if (this.ammo <= 0) { this.startReload(); return }
    this.ammo--
    this.addXp(1)
    const hit = Math.random() < 0.45
    const head = hit && Math.random() < 0.2
    if (hit) {
      this.kills++
      this.pushFeed(head ? '★ HEADSHOT' : '★ HIT')
    }
    const seed = Date.now()
    const s = this.settings
    void this.play([
      {
        holdMs: 130,
        draw: ctx => {
          drawCrosshair(ctx, s.crosshair, s.crosshairSize, 7)
          drawMuzzleFlash(ctx, rng(seed))
          if (hit) drawHitmarker(ctx, head)
        },
      },
    ])
    if (this.ammo === 0) this.startReload()
    this.render()
  }

  private pushFeed(text: string): void {
    this.feed.push({ text, until: Date.now() + 3500 })
    if (this.feed.length > 4) this.feed.shift()
  }

  // ── RPG ─────────────────────────────────────────────────────────────
  private cls() { return classById(this.settings.classId) }
  private slotPower(i: 0 | 1): Power { return powerById(this.cls(), this.settings.powers[i]) }
  private remaining(p: Power): number {
    return Math.max(0, ((this.cooldownUntil[p.id] ?? 0) - Date.now()) / 1000)
  }

  private cast(slot: 0 | 1 | null): void {
    if (slot === null) return
    const p = this.slotPower(slot)
    if (this.remaining(p) > 0) return
    this.cooldownUntil[p.id] = Date.now() + p.cd * 1000
    this.addXp(2)
    const seed = Date.now()
    void this.play([
      { holdMs: 140, draw: ctx => drawEffect(ctx, p.fx, 0, seed) },
      { holdMs: 320, draw: ctx => drawEffect(ctx, p.fx, 1, seed) },
      { holdMs: 200, draw: ctx => drawEffect(ctx, p.fx, 2, seed) },
    ])
    this.render()
  }

  private addXp(n: number): void {
    this.progress.xp += n
    this.progressDirty = true
  }

  // ── rendering ───────────────────────────────────────────────────────
  private drawBase(ctx: CanvasRenderingContext2D): void {
    const s = this.settings
    if (s.mode === 'fps') drawCrosshair(ctx, s.crosshair, s.crosshairSize)
    else drawReticle(ctx, s.rpgStyle === 'classic' ? 'ring' : s.rpgStyle === 'action' ? 'dot' : 'plus')
  }

  private async showBase(): Promise<void> {
    this.fxToken++
    this.pushImage(ctx => this.drawBase(ctx))
  }

  /** Plays effect frames, then returns to the crosshair. A newer effect cancels an older one. */
  private async play(frames: Frame[]): Promise<void> {
    const token = ++this.fxToken
    for (const f of frames) {
      if (token !== this.fxToken) return
      this.pushImage(f.draw)
      await sleep(f.holdMs)
    }
    if (token === this.fxToken) this.pushImage(ctx => this.drawBase(ctx))
  }

  private pushImage(draw: (ctx: CanvasRenderingContext2D) => void): void {
    const { canvas, ctx } = this.img
    clear(ctx)
    draw(ctx)
    // Snapshot now so later frames don't overwrite this one before it is encoded.
    const snap = document.createElement('canvas')
    snap.width = canvas.width
    snap.height = canvas.height
    snap.getContext('2d')!.drawImage(canvas, 0, 0)
    let png: Promise<Uint8Array> | null = null
    const encode = () => (png ??= canvasToPng(snap))
    for (const d of this.displays) d.image(snap, encode)
  }

  private tick(): void {
    const now = Date.now()
    if (this.reloadUntil && now >= this.reloadUntil) {
      const w = this.weapon()
      const need = w.mag - this.ammo
      const take = Math.min(need, this.reserve)
      this.ammo += take
      this.reserve -= take
      this.reloadUntil = 0
    }
    this.feed = this.feed.filter(f => f.until > now)
    if (this.settings.mode === 'fps' && this.settings.fpsStyle === 'arena' && now >= this.nextAliveDrop) {
      this.alive = Math.max(1, this.alive - 1 - Math.floor(Math.random() * 4))
      if (this.alive === 1) { this.pushFeed('★ VICTORY'); this.alive = 64 }
      this.nextAliveDrop = now + 15000 + Math.random() * 25000
    }
    this.render()
  }

  render(): void {
    const view = this.view()
    const layout = buildLayout(this.settings.mode, view)
    for (const d of this.displays) d.apply(layout)
  }

  private view(): View {
    const s = this.settings
    const now = new Date()
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const reload = this.reloadUntil
      ? Math.min(1, (Date.now() - this.reloadStart) / (this.reloadUntil - this.reloadStart))
      : null
    const p0 = this.slotPower(0)
    const p1 = this.slotPower(1)
    return {
      time,
      hp: this.sources.value(s.hpSource),
      hpCharging: this.sources.charging(s.hpSource),
      second: this.sources.value(s.secondSource),
      secondCharging: this.sources.charging(s.secondSource),
      fps: {
        style: s.fpsStyle,
        ammo: this.ammo,
        reserve: this.reserve,
        reload,
        weapon: this.weapon().name,
        kills: this.kills,
        feed: this.feed.map(f => f.text),
        alive: this.alive,
        heading: this.sources.heading,
      },
      rpg: {
        style: s.rpgStyle,
        cls: this.cls(),
        level: 1 + Math.floor(this.progress.xp / 25),
        xp: this.progress.xp,
        slots: [
          { power: p0, remaining: this.remaining(p0), active: this.active === 0 },
          { power: p1, remaining: this.remaining(p1), active: this.active === 1 },
        ],
      },
    }
  }
}
