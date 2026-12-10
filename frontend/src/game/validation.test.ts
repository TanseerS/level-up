import { describe, expect, it } from 'vitest'
import { validateAchievementInput } from '@shared/game/validation'

const now = new Date('2026-12-10T12:00:00Z')
const valid = {
  title: '  Passed AWS Solutions Architect  ',
  category: 'CERTIFICATION',
  size: 'LARGE',
  date: '2026-12-01',
  visibility: 'PUBLIC',
}

describe('validateAchievementInput', () => {
  it('accepts and trims valid input', () => {
    const r = validateAchievementInput({ ...valid, description: '', proofUrl: ' https://credly.com/x ' }, now)
    expect(r).toEqual({
      ok: true,
      value: { ...valid, title: 'Passed AWS Solutions Architect', description: null, proofUrl: 'https://credly.com/x' },
    })
  })

  it('defaults visibility to public', () => {
    const { visibility: _, ...rest } = valid
    const r = validateAchievementInput(rest, now)
    expect(r.ok && r.value.visibility).toBe('PUBLIC')
  })

  it('rejects bad fields with messages', () => {
    const r = validateAchievementInput(
      { title: ' ', category: 'NAP', size: 'HUGE', date: '2026-02-30', proofUrl: 'javascript:alert(1)', visibility: 'X' },
      now,
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['category', 'date', 'proofUrl', 'size', 'title', 'visibility'])
  })

  it('rejects dates in the future but allows a day of time-zone slack', () => {
    expect(validateAchievementInput({ ...valid, date: '2026-12-11' }, now).ok).toBe(true)
    expect(validateAchievementInput({ ...valid, date: '2026-12-20' }, now).ok).toBe(false)
  })

  it('rejects overly long text', () => {
    expect(validateAchievementInput({ ...valid, title: 'x'.repeat(121) }, now).ok).toBe(false)
    expect(validateAchievementInput({ ...valid, description: 'x'.repeat(1001) }, now).ok).toBe(false)
  })
})
