// Turns the current game state into container boxes for each HUD style.
// The glasses font is proportional with one size, so alignment uses rough
// width estimates and space padding.
import type { Box, Layout } from './display'
import type { FpsStyle, Power, RpgClass, RpgStyle } from './data'

export interface SlotView {
  power: Power
  remaining: number // seconds, 0 = ready
  active: boolean
}

export interface View {
  time: string
  hp: number | null
  hpCharging: boolean
  second: number | null
  secondCharging: boolean
  fps: {
    style: FpsStyle
    ammo: number
    reserve: number
    reload: number | null // 0..1 progress while reloading
    weapon: string
    kills: number
    feed: string[]
    alive: number
    heading: number | null
  }
  rpg: {
    style: RpgStyle
    cls: RpgClass
    level: number
    xp: number
    slots: [SlotView, SlotView]
  }
}

// ── text helpers ──────────────────────────────────────────────────────
const CHAR_W = 11 // average glyph width estimate, px
const SPACE_W = 6

// Block/line glyphs are ~20 px wide in the firmware font (measured in the simulator).
const estW = (s: string) => [...s].reduce((w, ch) => w + (ch === ' ' ? SPACE_W : /[━─▁▂▃▄▅▆▇█]/.test(ch) ? 20 : /[iIl.,:;!|' ]/.test(ch) ? 5 : CHAR_W), 0)
const spaces = (px: number) => ' '.repeat(Math.max(0, Math.round(px / SPACE_W)))
const right = (s: string, w: number) => spaces(w - estW(s)) + s
const center = (s: string, w: number) => spaces((w - estW(s)) / 2) + s
const padTo = (s: string, px: number) => s + spaces(px - estW(s))

export function bar(pct: number | null, n: number): string {
  // Tall blocks for the filled part, flat blocks for the empty part: these stay
  // distinguishable on the glasses, unlike ━ vs ─ which render alike.
  if (pct === null) return '▁'.repeat(n)
  const f = Math.max(0, Math.min(n, Math.round((pct / 100) * n)))
  return '▅'.repeat(f) + '▁'.repeat(n - f)
}
const num = (v: number | null, charging = false) => (v === null ? '--' : `${v}${charging ? '▲' : ''}`)
const chg = (charging: boolean) => (charging ? ' ▲' : '')
const cdBar = (remaining: number, cd: number, n: number) => {
  const f = Math.max(0, Math.min(n, Math.round((remaining / cd) * n)))
  return '▃'.repeat(f) + '▁'.repeat(n - f)
}
const secs = (s: number) => `${Math.ceil(s)}s`

function compass(heading: number | null): string {
  if (heading === null) heading = 0
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  const step = 22.5
  const base = Math.round(heading / step) * step
  const parts: string[] = []
  for (let i = -3; i <= 3; i++) {
    const deg = (((base + i * step) % 360) + 360) % 360
    parts.push(deg % 45 === 0 ? names[deg / 45] : '·')
  }
  return parts.join('   ')
}

function face(hp: number | null): string {
  if (hp === null) return '[o_o]'
  if (hp > 80) return '[^_^]'
  if (hp > 50) return '[o_o]'
  if (hp > 25) return '[>_<]'
  return '[x_x]'
}

// ── FPS ───────────────────────────────────────────────────────────────
function fpsLayout(v: View): Layout {
  const f = v.fps
  const hpTxt = `+ ${num(v.hp, v.hpCharging)}`
  const ammoTxt = `${f.ammo} / ${f.reserve}`
  const weaponTxt = f.reload !== null ? `RELOAD ${bar(f.reload * 100, 3)}` : f.weapon

  if (f.style === 'tactical') {
    return {
      key: 'fps-tactical',
      image: { x: 144, y: 66 },
      boxes: [
        { id: 3, name: 'feed', x: 8, y: 4, w: 200, h: 56, content: f.feed.slice(-2).join('\n'), color: 2 },
        { id: 4, name: 'clock', x: 238, y: 4, w: 100, h: 56, content: `${center(v.time, 92)}\n${center(`K ${f.kills}`, 92)}`, color: 4 },
        { id: 5, name: 'hp', x: 8, y: 226, w: 300, h: 30, content: `${padTo(hpTxt, 62)}${bar(v.hp, 10)}`, color: 4 },
        { id: 6, name: 'armor', x: 8, y: 254, w: 300, h: 30, content: `${padTo(`■ ${num(v.second, v.secondCharging)}`, 62)}${bar(v.second, 10)}`, color: 2 },
        { id: 7, name: 'ammo', x: 416, y: 226, w: 156, h: 30, content: right(ammoTxt, 148), color: 4 },
        { id: 8, name: 'weapon', x: 416, y: 254, w: 156, h: 30, content: right(weaponTxt, 148), color: 2 },
      ],
    }
  }

  if (f.style === 'retro') {
    const keys = Math.min(3, Math.floor(f.kills / 5))
    const cols: [string, string][] = [
      [String(f.ammo), f.reload !== null ? 'RELOAD' : 'AMMO'],
      [`${num(v.hp, v.hpCharging)}%`, 'HEALTH'],
      [face(v.hp), 'YOU'],
      [`${num(v.second, v.secondCharging)}%`, 'ARMOR'],
      [['■', '■', '■'].map((k, i) => (i < keys ? k : '□')).join(' '), 'KEYS'],
    ]
    return {
      key: 'fps-retro',
      image: { x: 144, y: 64 },
      boxes: [
        { id: 3, name: 'clock', x: 480, y: 4, w: 92, h: 30, content: v.time, color: 2 },
        { id: 4, name: 'frame', x: 4, y: 212, w: 568, h: 74, content: ' ', color: 4, border: 2, borderColor: 12, radius: 6 },
        ...cols.map(([val, label], i): Box => ({
          id: 5 + i, name: `col${i}`, x: 12 + i * 111, y: 218, w: 108, h: 62,
          content: `${center(val, 104)}\n${center(label, 104)}`, color: 4,
        })),
      ],
    }
  }

  // arena
  return {
    key: 'fps-arena',
    image: { x: 144, y: 66 },
    boxes: [
      { id: 3, name: 'compass', x: 138, y: 2, w: 300, h: 58, content: `${center(compass(f.heading), 292)}\n${center('▼', 292)}`, color: 4 },
      { id: 4, name: 'alive', x: 456, y: 2, w: 116, h: 58, content: `${right(`ALIVE ${f.alive}`, 110)}\n${right(`★ ${f.kills}`, 110)}`, color: 4 },
      { id: 5, name: 'shield', x: 150, y: 228, w: 276, h: 28, content: `${bar(v.second, 10)} ${num(v.second, v.secondCharging)}`, color: 2 },
      { id: 6, name: 'hp', x: 150, y: 256, w: 276, h: 28, content: `${bar(v.hp, 10)} ${num(v.hp, v.hpCharging)}`, color: 4 },
      { id: 7, name: 'ammo', x: 452, y: 228, w: 120, h: 56, content: `${right(`${f.ammo} │ ${f.reserve}`, 114)}\n${right(f.reload !== null ? bar(f.reload * 100, 4) : f.weapon, 114)}`, color: 4 },
    ],
  }
}

// ── RPG ───────────────────────────────────────────────────────────────
const label = (p: Power, max: number) => (p.name.length <= max ? p.name : p.short)

function rpgLayout(v: View): Layout {
  const r = v.rpg
  const [s0, s1] = r.slots
  const activeIdx = s0.active ? 0 : 1

  if (r.style === 'classic') {
    const slot = (s: SlotView, i: number): Box => ({
      id: 5 + i, name: `slot${i}`, x: 118 + i * 174, y: 214, w: 166, h: 72,
      content: `${s.active ? '★' : '☆'} ${i + 1} ${label(s.power, 9)}\n${s.remaining > 0 ? `${cdBar(s.remaining, s.power.cd, 5)} ${secs(s.remaining)}` : 'READY'}`,
      color: s.remaining > 0 ? 2 : 4,
      border: s.active ? 3 : 1, borderColor: s.active ? 15 : 6, radius: 6, pad: 3,
    })
    return {
      key: `rpg-classic-${activeIdx}`,
      image: { x: 144, y: 64 },
      boxes: [
        {
          id: 3, name: 'status', x: 4, y: 2, w: 256, h: 100, color: 4, border: 2, borderColor: 10, radius: 6, pad: 3,
          content: `Lv ${r.level}  ${r.cls.name}\nHP ${bar(v.hp, 7)} ${num(v.hp, v.hpCharging)}\n${r.cls.resource} ${bar(v.second, 7)} ${num(v.second, v.secondCharging)}`,
        },
        { id: 4, name: 'clock', x: 480, y: 4, w: 92, h: 30, content: v.time, color: 2 },
        slot(s0, 0),
        slot(s1, 1),
      ],
    }
  }

  if (r.style === 'action') {
    const slot = (s: SlotView, i: number): Box => ({
      id: 5 + i, name: `slot${i}`, x: 8 + i * 80, y: 218, w: 72, h: 66,
      content: `${center(s.power.short, 60)}\n${center(s.remaining > 0 ? String(Math.ceil(s.remaining)) : '●', 60)}`,
      color: s.remaining > 0 ? 2 : 4,
      border: s.active ? 3 : 1, borderColor: s.active ? 15 : 6, radius: 4, pad: 2,
    })
    return {
      key: `rpg-action-${activeIdx}`,
      image: { x: 144, y: 64 },
      boxes: [
        { id: 3, name: 'hp', x: 8, y: 4, w: 340, h: 30, content: bar(v.hp, 15) + chg(v.hpCharging), color: 4 },
        { id: 4, name: 'res', x: 8, y: 32, w: 340, h: 30, content: bar(v.second, 11) + chg(v.secondCharging), color: 2 },
        slot(s0, 0),
        slot(s1, 1),
        { id: 7, name: 'xp', x: 436, y: 254, w: 136, h: 30, content: right(`★ ${(r.xp * 10).toLocaleString('en-US')}`, 128), color: 4 },
      ],
    }
  }

  // jrpg
  const line1 = `${padTo(r.cls.name, 230)}HP ${num(v.hp, v.hpCharging)}/100    ${r.cls.resource} ${num(v.second, v.secondCharging)}/100`
  const opt = (s: SlotView) => `${s.active ? '▶' : '   '} ${s.power.name}${s.remaining > 0 ? ` (${Math.ceil(s.remaining)})` : ''}`
  const line2 = `${padTo(opt(s0), 270)}${opt(s1)}`
  return {
    key: 'rpg-jrpg',
    image: { x: 144, y: 62 },
    boxes: [
      { id: 3, name: 'level', x: 8, y: 4, w: 120, h: 30, content: `Lv ${r.level}`, color: 2 },
      { id: 4, name: 'clock', x: 480, y: 4, w: 92, h: 30, content: v.time, color: 2 },
      { id: 5, name: 'menu', x: 4, y: 210, w: 568, h: 76, content: `${line1}\n${line2}`, color: 4, border: 3, borderColor: 15, radius: 8, pad: 6 },
    ],
  }
}

export function buildLayout(mode: 'fps' | 'rpg', v: View): Layout {
  return mode === 'fps' ? fpsLayout(v) : rpgLayout(v)
}
