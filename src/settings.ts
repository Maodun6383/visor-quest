import type { CastMapping, FpsStyle, GaugeSource, Mode, RpgStyle } from './data'
import { classById } from './data'

export interface Settings {
  mode: Mode
  fpsStyle: FpsStyle
  crosshair: number // 1–8
  crosshairSize: number // 0.75 | 1 | 1.3
  rpgStyle: RpgStyle
  classId: string
  powers: [string, string]
  mapping: CastMapping
  hpSource: GaugeSource
  secondSource: GaugeSource
}

export interface Progress {
  xp: number
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'fps',
  fpsStyle: 'tactical',
  crosshair: 1,
  crosshairSize: 1,
  rpgStyle: 'classic',
  classId: 'mage',
  powers: ['lightning', 'fireball'],
  mapping: 'split',
  hpSource: 'glasses',
  secondSource: 'phone',
}

const KEY = 'visorquest.settings.v1'
const PKEY = 'visorquest.progress.v1'

type KV = {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
}

let store: KV = {
  async get(key) {
    try { return window.localStorage.getItem(key) } catch { return null }
  },
  async set(key, value) {
    try { window.localStorage.setItem(key, value) } catch { /* storage unavailable */ }
  },
}

/** Prefer the Even app's storage when the bridge is present; keep localStorage as a mirror. */
export function useBridgeStorage(bridge: {
  getLocalStorage(k: string): Promise<string>
  setLocalStorage(k: string, v: string): Promise<boolean>
}): void {
  const local = store
  store = {
    async get(key) {
      try {
        const v = await bridge.getLocalStorage(key)
        if (v) return v
      } catch { /* fall through */ }
      return local.get(key)
    },
    async set(key, value) {
      await local.set(key, value)
      try { await bridge.setLocalStorage(key, value) } catch { /* ignore */ }
    },
  }
}

export function sanitize(s: Partial<Settings>): Settings {
  const out: Settings = { ...DEFAULT_SETTINGS, ...s }
  const cls = classById(out.classId)
  out.classId = cls.id
  const ids = cls.powers.map(x => x.id)
  let [a, b] = Array.isArray(out.powers) ? out.powers : cls.defaults
  if (!ids.includes(a)) a = cls.defaults[0]
  if (!ids.includes(b) || b === a) b = ids.find(x => x !== a) ?? cls.defaults[1]
  out.powers = [a, b]
  if (!(out.crosshair >= 1 && out.crosshair <= 8)) out.crosshair = 1
  if (![0.75, 1, 1.3].includes(out.crosshairSize)) out.crosshairSize = 1
  return out
}

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await store.get(KEY)
    return sanitize(raw ? JSON.parse(raw) : {})
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export const saveSettings = (s: Settings) => store.set(KEY, JSON.stringify(s))

export async function loadProgress(): Promise<Progress> {
  try {
    const raw = await store.get(PKEY)
    const v = raw ? JSON.parse(raw) : {}
    return { xp: Number(v.xp) || 0 }
  } catch {
    return { xp: 0 }
  }
}

export const saveProgress = (p: Progress) => store.set(PKEY, JSON.stringify(p))
