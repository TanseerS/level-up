import type { Profile } from './engine'

export const WORLD_TIERS = [
  { name: 'Wilderness Camp', icon: '🏕️', unlock: 'Where every hero begins' },
  { name: 'Village Square', icon: '🏘️', unlock: 'Get 1 promotion' },
  { name: 'Castle Courtyard', icon: '🏰', unlock: 'Get 2 promotions' },
  { name: 'Throne Hall', icon: '👑', unlock: 'Get 3 promotions' },
] as const

export type WorldTier = 0 | 1 | 2 | 3

/** Promotions make the hero's world grander. */
export function worldTier(p: Profile): WorldTier {
  return Math.min(3, p.counts.PROMOTION) as WorldTier
}
