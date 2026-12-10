import { describe, expect, it } from 'vitest'
import { computeProfile, scoreAchievement, type Category, type Size } from '@shared/game/engine'
import { equippedGear, newGear, unlockedGear } from '@shared/game/gear'

const a = (category: Category, size: Size, n = 1) =>
  Array.from({ length: n }, () => ({ category, ...scoreAchievement(category, size) }))

describe('gear', () => {
  it('a fresh hero has no gear', () => {
    expect(unlockedGear(computeProfile([]))).toEqual([])
  })

  it('certifications upgrade the shield and only the best one is worn', () => {
    expect(unlockedGear(computeProfile(a('CERTIFICATION', 'SMALL')))).toContain('woodenShield')
    const five = computeProfile(a('CERTIFICATION', 'SMALL', 5))
    expect(unlockedGear(five)).toEqual(expect.arrayContaining(['woodenShield', 'ironShield', 'runeShield']))
    expect(equippedGear(unlockedGear(five)).filter((g) => g.endsWith('Shield'))).toEqual(['runeShield'])
  })

  it('promotions unlock armor tiers and pauldrons', () => {
    const two = equippedGear(unlockedGear(computeProfile(a('PROMOTION', 'SMALL', 2))))
    expect(two).toEqual(expect.arrayContaining(['ironPlate', 'pauldrons']))
    expect(two).not.toContain('leatherVest')
  })

  it('stat levels unlock sword, circlet, boots and capes', () => {
    const p = computeProfile([
      ...a('STRENGTH', 'LARGE', 2),
      ...a('LEARNING', 'LARGE', 2),
      ...a('FITNESS', 'LARGE', 2),
      ...a('LANGUAGE', 'LARGE', 1),
    ])
    expect(unlockedGear(p)).toEqual(expect.arrayContaining(['sword', 'circlet', 'boots', 'travelCape']))
  })

  it('reports newly unlocked gear', () => {
    const before = computeProfile([])
    const after = computeProfile(a('CERTIFICATION', 'LARGE'))
    expect(newGear(before, after)).toEqual(['woodenShield'])
  })
})
