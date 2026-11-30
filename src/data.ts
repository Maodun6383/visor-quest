// Static game content: FPS styles, RPG styles, classes, powers, crosshairs.
// All strings that reach the glasses are plain ASCII / uppercase English,
// because glyphs missing from the firmware font are silently dropped.

export type Mode = 'fps' | 'rpg'
export type FpsStyle = 'tactical' | 'retro' | 'arena'
export type RpgStyle = 'classic' | 'action' | 'jrpg'

export type FxKind =
  | 'bolt' | 'fireball' | 'frost' | 'arcane' | 'blink'
  | 'holy' | 'beam' | 'ground' | 'shield' | 'plus'
  | 'impact' | 'slash' | 'shout' | 'speed' | 'wall'
  | 'spear' | 'drain' | 'corpse' | 'curse' | 'raise'
  | 'renew' | 'sanctuary' | 'rays'
  | 'arrow' | 'multi' | 'trap' | 'volley' | 'hawk'

export interface Power {
  id: string
  name: string // shown on glasses
  short: string // 3–5 chars, compact slots
  cd: number // cooldown, seconds
  fx: FxKind
}

export interface RpgClass {
  id: string
  name: string // glasses
  tr: string // phone UI
  role: string // phone UI
  resource: string // label of the 2nd bar
  powers: Power[]
  defaults: [string, string]
}

const p = (id: string, name: string, short: string, cd: number, fx: FxKind): Power => ({ id, name, short, cd, fx })

export const CLASSES: RpgClass[] = [
  {
    id: 'mage', name: 'MAGE', tr: 'Büyücü', role: 'Hasar · uzaktan büyü', resource: 'MP',
    powers: [
      p('lightning', 'LIGHTNING', 'LGT', 3, 'bolt'),
      p('fireball', 'FIREBALL', 'FIRE', 5, 'fireball'),
      p('frostnova', 'FROST NOVA', 'FRST', 6, 'frost'),
      p('arcane', 'ARCANE BLAST', 'ARC', 8, 'arcane'),
      p('blink', 'BLINK', 'BLNK', 10, 'blink'),
    ],
    defaults: ['lightning', 'fireball'],
  },
  {
    id: 'paladin', name: 'PALADIN', tr: 'Kutsal şövalye', role: 'Hibrit · hasar + koruma', resource: 'HOLY',
    powers: [
      p('holystrike', 'HOLY STRIKE', 'HOLY', 4, 'holy'),
      p('judgment', 'JUDGMENT', 'JDG', 6, 'beam'),
      p('consecrate', 'CONSECRATE', 'CONS', 8, 'ground'),
      p('divineshield', 'DIVINE SHIELD', 'SHLD', 20, 'shield'),
      p('layonhands', 'LAY ON HANDS', 'LOH', 30, 'plus'),
    ],
    defaults: ['holystrike', 'divineshield'],
  },
  {
    id: 'warrior', name: 'WARRIOR', tr: 'Savaşçı', role: 'Tank · kalkan ve öfke', resource: 'RAGE',
    powers: [
      p('shieldbash', 'SHIELD BASH', 'BASH', 5, 'impact'),
      p('whirlwind', 'WHIRLWIND', 'WHRL', 6, 'slash'),
      p('taunt', 'TAUNT', 'TNT', 8, 'shout'),
      p('charge', 'CHARGE', 'CHRG', 10, 'speed'),
      p('shieldwall', 'SHIELD WALL', 'WALL', 25, 'wall'),
    ],
    defaults: ['shieldbash', 'shieldwall'],
  },
  {
    id: 'necromancer', name: 'NECROMANCER', tr: 'Ölü çağıran', role: 'Hasar · lanet ve çağırma', resource: 'SOULS',
    powers: [
      p('bonespear', 'BONE SPEAR', 'BONE', 4, 'spear'),
      p('lifedrain', 'LIFE DRAIN', 'DRN', 6, 'drain'),
      p('corpseblast', 'CORPSE BLAST', 'CRPS', 8, 'corpse'),
      p('curse', 'CURSE', 'CRS', 10, 'curse'),
      p('raisedead', 'RAISE DEAD', 'RAISE', 15, 'raise'),
    ],
    defaults: ['bonespear', 'raisedead'],
  },
  {
    id: 'cleric', name: 'CLERIC', tr: 'Şifacı', role: 'Destek · iyileştirme', resource: 'FAITH',
    powers: [
      p('heal', 'HEAL', 'HEAL', 3, 'plus'),
      p('smite', 'SMITE', 'SMT', 4, 'beam'),
      p('renew', 'RENEW', 'RNW', 6, 'renew'),
      p('sanctuary', 'SANCTUARY', 'SNCT', 12, 'sanctuary'),
      p('resurrect', 'RESURRECT', 'REZ', 60, 'rays'),
    ],
    defaults: ['heal', 'renew'],
  },
  {
    id: 'ranger', name: 'RANGER', tr: 'Okçu', role: 'Hasar · uzaktan ok', resource: 'FOCUS',
    powers: [
      p('powershot', 'POWER SHOT', 'SHOT', 4, 'arrow'),
      p('multishot', 'MULTI-SHOT', 'MULTI', 6, 'multi'),
      p('trap', 'TRAP', 'TRAP', 10, 'trap'),
      p('volley', 'VOLLEY', 'VLY', 12, 'volley'),
      p('hawk', 'HAWK', 'HAWK', 15, 'hawk'),
    ],
    defaults: ['powershot', 'multishot'],
  },
]

export const classById = (id: string): RpgClass => CLASSES.find(c => c.id === id) ?? CLASSES[0]
export const powerById = (cls: RpgClass, id: string): Power => cls.powers.find(x => x.id === id) ?? cls.powers[0]

export interface Weapon {
  name: string
  mag: number
  reserve: number
  reloadMs: number
}

export const FPS_STYLES: Record<FpsStyle, { label: string; hint: string; weapon: Weapon; crosshair: number }> = {
  tactical: { label: 'A · Taktik', hint: 'CS tarzı', weapon: { name: 'RIFLE', mag: 30, reserve: 90, reloadMs: 2200 }, crosshair: 1 },
  retro: { label: 'B · Retro', hint: 'Doom tarzı', weapon: { name: 'SHOTGUN', mag: 50, reserve: 200, reloadMs: 1500 }, crosshair: 6 },
  arena: { label: 'C · Arena', hint: 'Battle royale tarzı', weapon: { name: 'AR', mag: 25, reserve: 100, reloadMs: 2000 }, crosshair: 3 },
}

export const RPG_STYLES: Record<RpgStyle, { label: string; hint: string }> = {
  classic: { label: 'D · Klasik', hint: 'MMO tarzı' },
  action: { label: 'E · Aksiyon', hint: 'Souls tarzı' },
  jrpg: { label: 'F · Retro', hint: 'JRPG tarzı' },
}

export const CROSSHAIRS = [
  { id: 1, label: 'Klasik' },
  { id: 2, label: 'Nokta' },
  { id: 3, label: 'Halka + nokta' },
  { id: 4, label: 'T' },
  { id: 5, label: 'Ok' },
  { id: 6, label: 'Retro artı' },
  { id: 7, label: 'Keskin nişancı' },
  { id: 8, label: 'Köşeli' },
]

export type GaugeSource = 'glasses' | 'phone' | 'day' | 'full'
export const GAUGE_SOURCES: Record<GaugeSource, string> = {
  glasses: 'Gözlük pili',
  phone: 'Telefon pili',
  day: 'Günün kalanı',
  full: 'Sabit %100',
}

export type CastMapping = 'split' | 'active' | 'temples' | 'random'
export const CAST_MAPPINGS: Record<CastMapping, string> = {
  split: 'Gözlük = 1. güç, yüzük = 2. güç',
  active: 'Her dokunuş aktif gücü atar (kaydırarak değiştir)',
  temples: 'Sağ sap = 1, sol sap = 2, yüzük = aktif',
  random: 'Hazır güçlerden rastgele biri',
}
