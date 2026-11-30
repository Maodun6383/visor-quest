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
  tr: string // phone UI subtitle
  role: string // phone UI
  resource: string // label of the 2nd bar
  powers: Power[]
  defaults: [string, string]
}

const p = (id: string, name: string, short: string, cd: number, fx: FxKind): Power => ({ id, name, short, cd, fx })

export const CLASSES: RpgClass[] = [
  {
    id: 'mage', name: 'MAGE', tr: 'Spellcaster', role: 'Damage · ranged spells', resource: 'MP',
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
    id: 'paladin', name: 'PALADIN', tr: 'Holy knight', role: 'Hybrid · damage + protection', resource: 'HOLY',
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
    id: 'warrior', name: 'WARRIOR', tr: 'Fighter', role: 'Tank · shield and rage', resource: 'RAGE',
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
    id: 'necromancer', name: 'NECROMANCER', tr: 'Summoner of the dead', role: 'Damage · curses and minions', resource: 'SOULS',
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
    id: 'cleric', name: 'CLERIC', tr: 'Healer', role: 'Support · healing', resource: 'FAITH',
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
    id: 'ranger', name: 'RANGER', tr: 'Archer', role: 'Damage · ranged bow', resource: 'FOCUS',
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
  tactical: { label: 'A · Tactical', hint: 'Competitive shooter', weapon: { name: 'RIFLE', mag: 30, reserve: 90, reloadMs: 2200 }, crosshair: 1 },
  retro: { label: 'B · Retro', hint: '90s shooter', weapon: { name: 'SHOTGUN', mag: 50, reserve: 200, reloadMs: 1500 }, crosshair: 6 },
  arena: { label: 'C · Arena', hint: 'Battle royale', weapon: { name: 'AR', mag: 25, reserve: 100, reloadMs: 2000 }, crosshair: 3 },
}

export const RPG_STYLES: Record<RpgStyle, { label: string; hint: string }> = {
  classic: { label: 'D · Classic', hint: 'MMO' },
  action: { label: 'E · Action', hint: 'Souls-like' },
  jrpg: { label: 'F · Retro', hint: 'JRPG' },
}

export const CROSSHAIRS = [
  { id: 1, label: 'Classic' },
  { id: 2, label: 'Dot' },
  { id: 3, label: 'Ring + dot' },
  { id: 4, label: 'T' },
  { id: 5, label: 'Chevron' },
  { id: 6, label: 'Retro plus' },
  { id: 7, label: 'Sniper' },
  { id: 8, label: 'Brackets' },
]

export type GaugeSource = 'glasses' | 'phone' | 'day' | 'full'
export const GAUGE_SOURCES: Record<GaugeSource, string> = {
  glasses: 'Glasses battery',
  phone: 'Phone battery',
  day: 'Time left in day',
  full: 'Always 100%',
}

export type CastMapping = 'split' | 'active' | 'temples' | 'random'
export const CAST_MAPPINGS: Record<CastMapping, string> = {
  split: 'Glasses = power 1, ring = power 2',
  active: 'Every tap casts the active power (swipe to switch)',
  temples: 'Right temple = 1, left temple = 2, ring = active',
  random: 'A random ready power',
}
