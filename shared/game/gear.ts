import type { Profile } from './engine'

export type GearSlot = 'shield' | 'armor' | 'shoulders' | 'back' | 'cape' | 'head' | 'feet'

export const GEAR = {
  woodenShield: { name: 'Wooden Buckler', slot: 'shield', icon: '🛡️', unlock: 'Earn 1 certification' },
  ironShield: { name: 'Iron Kite Shield', slot: 'shield', icon: '🛡️', unlock: 'Earn 3 certifications' },
  runeShield: { name: 'Runed Aegis', slot: 'shield', icon: '🛡️', unlock: 'Earn 5 certifications' },
  leatherVest: { name: 'Leather Jerkin', slot: 'armor', icon: '🦺', unlock: 'Get 1 promotion' },
  ironPlate: { name: 'Iron Breastplate', slot: 'armor', icon: '🥋', unlock: 'Get 2 promotions' },
  goldPlate: { name: 'Gilded Commander Plate', slot: 'armor', icon: '👑', unlock: 'Get 3 promotions' },
  pauldrons: { name: 'Steel Pauldrons', slot: 'shoulders', icon: '⚙️', unlock: 'Get 2 promotions' },
  sword: { name: 'Squire’s Longsword', slot: 'back', icon: '🗡️', unlock: 'Reach STR level 3' },
  travelCape: { name: 'Traveller’s Cape', slot: 'cape', icon: '🧣', unlock: 'Reach LANG level 2' },
  royalCape: { name: 'Polyglot’s Royal Cape', slot: 'cape', icon: '🧣', unlock: 'Reach LANG level 5' },
  circlet: { name: 'Scholar’s Circlet', slot: 'head', icon: '💠', unlock: 'Reach INT level 3' },
  boots: { name: 'Pathfinder Boots', slot: 'feet', icon: '🥾', unlock: 'Reach VIT level 3' },
} as const satisfies Record<string, { name: string; slot: GearSlot; icon: string; unlock: string }>

export type GearId = keyof typeof GEAR
export const GEAR_IDS = Object.keys(GEAR) as GearId[]

/** Every gear item the hero has earned (including lower tiers that were since upgraded). */
export function unlockedGear(p: Profile): GearId[] {
  const certs = p.counts.CERTIFICATION
  const promos = p.counts.PROMOTION
  const unlocked: GearId[] = []
  if (certs >= 1) unlocked.push('woodenShield')
  if (certs >= 3) unlocked.push('ironShield')
  if (certs >= 5) unlocked.push('runeShield')
  if (promos >= 1) unlocked.push('leatherVest')
  if (promos >= 2) unlocked.push('ironPlate', 'pauldrons')
  if (promos >= 3) unlocked.push('goldPlate')
  if (p.stats.STR.level >= 3) unlocked.push('sword')
  if (p.stats.LANG.level >= 2) unlocked.push('travelCape')
  if (p.stats.LANG.level >= 5) unlocked.push('royalCape')
  if (p.stats.INT.level >= 3) unlocked.push('circlet')
  if (p.stats.VIT.level >= 3) unlocked.push('boots')
  return unlocked
}

/** The best unlocked item per slot: what the hero actually wears. */
export function equippedGear(unlocked: readonly GearId[]): GearId[] {
  const best = new Map<GearSlot, GearId>()
  // GEAR is ordered from lowest to highest tier within each slot.
  for (const id of GEAR_IDS) if (unlocked.includes(id)) best.set(GEAR[id].slot, id)
  return [...best.values()]
}

/** Gear newly unlocked between two profiles. */
export function newGear(before: Profile, after: Profile): GearId[] {
  const had = new Set(unlockedGear(before))
  return unlockedGear(after).filter((id) => !had.has(id))
}
