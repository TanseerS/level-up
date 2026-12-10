import { describe, expect, it } from 'vitest'
import { combineGrowth, isPersonalRecord, measuredGrowth, validateMeasurementInput, type Measurement } from '@shared/game/measurements'
import { toPublicProfile } from '@shared/game/publicProfile'
import { questProgress, questReward, validateQuestInput, type Quest } from '@shared/game/quests'
import { DEFAULT_SETTINGS, normalizeSettings } from '@shared/game/settings'
import type { GameData } from '@shared/game/types'

let n = 0
const m = (type: Measurement['type'], value: number, date: string): Measurement => ({
  id: `m${++n}`,
  type,
  value,
  date,
  createdAt: `${date}T08:00:00.000Z`,
})

const now = new Date('2026-12-10T12:00:00Z')

describe('measurements', () => {
  it('validates ranges and dates', () => {
    expect(validateMeasurementInput({ type: 'WEIGHT', value: '82.46', date: '2026-12-01' }, now)).toEqual({
      ok: true,
      value: { type: 'WEIGHT', value: 82.5, date: '2026-12-01' },
    })
    expect(validateMeasurementInput({ type: 'WEIGHT', value: 5, date: '2026-12-01' }, now).ok).toBe(false)
    expect(validateMeasurementInput({ type: 'NAP', value: 5, date: '2026-12-01' }, now).ok).toBe(false)
    expect(validateMeasurementInput({ type: 'BENCH', value: 80, date: '2027-01-01' }, now).ok).toBe(false)
  })

  it('needs two entries before measured growth counts', () => {
    expect(measuredGrowth([m('WEIGHT', 90, '2026-01-01')], DEFAULT_SETTINGS)).toEqual({ lean: null, muscle: null })
  })

  it('measures weight loss toward the target', () => {
    const ms = [m('WEIGHT', 90, '2026-01-01'), m('WEIGHT', 85, '2026-06-01')]
    expect(measuredGrowth(ms, { targetWeightKg: 80, targetBodyFat: null }).lean).toBeCloseTo(0.5)
    // Default goal is a 10% loss.
    expect(measuredGrowth(ms, { targetWeightKg: null, targetBodyFat: null }).lean).toBeCloseTo(5 / 9)
  })

  it('measures lift improvement (+50% = fully grown)', () => {
    const ms = [m('BENCH', 60, '2026-01-01'), m('BENCH', 75, '2026-05-01'), m('BENCH', 70, '2026-06-01')]
    expect(measuredGrowth(ms, DEFAULT_SETTINGS).muscle).toBeCloseTo(0.5)
  })

  it('detects personal records for lifts only', () => {
    const ms = [m('BENCH', 60, '2026-01-01'), m('BENCH', 65, '2026-02-01')]
    expect(isPersonalRecord(ms, ms[1])).toBe(true)
    expect(isPersonalRecord(ms, ms[0])).toBe(false)
    const w = [m('WEIGHT', 90, '2026-01-01'), m('WEIGHT', 95, '2026-02-01')]
    expect(isPersonalRecord(w, w[1])).toBe(false)
  })

  it('blends measured growth into stat growth', () => {
    expect(combineGrowth({ muscle: 0.2, lean: 0.2, posture: 0.3 }, { lean: 1, muscle: null })).toEqual({
      muscle: 0.2,
      lean: 0.4 * 0.2 + 0.6,
      posture: 0.3,
    })
  })
})

const quest = (over: Partial<Quest> = {}): Quest => ({
  id: 'q1',
  title: 'Lose 5 kg',
  description: null,
  category: 'FITNESS',
  size: 'LARGE',
  targetDate: '2027-03-01',
  status: 'ACTIVE',
  visibility: 'PUBLIC',
  measurementType: null,
  startValue: null,
  targetValue: null,
  progress: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
  completedAt: null,
  ...over,
})

describe('quests', () => {
  it('validates measurement quests in the right direction', () => {
    const base = { title: 'Cut', category: 'FITNESS', size: 'LARGE', targetDate: '2027-03-01', measurementType: 'WEIGHT' }
    expect(validateQuestInput({ ...base, startValue: 90, targetValue: 85 }, now).ok).toBe(true)
    expect(validateQuestInput({ ...base, startValue: 90, targetValue: 95 }, now).ok).toBe(false)
    expect(validateQuestInput({ ...base, targetDate: '2026-01-01', startValue: 90, targetValue: 85 }, now).ok).toBe(false)
  })

  it('tracks progress from measurements logged after the quest started', () => {
    const q = quest({ measurementType: 'WEIGHT', startValue: 90, targetValue: 85 })
    const ms = [m('WEIGHT', 80, '2026-11-01'), m('WEIGHT', 87.5, '2026-12-05')]
    expect(questProgress(q, ms)).toBeCloseTo(0.5)
    expect(questProgress(quest({ progress: 40 }), [])).toBeCloseTo(0.4)
    expect(questProgress(quest({ status: 'COMPLETED' }), [])).toBe(1)
  })

  it('gives +50% XP when finished on time', () => {
    expect(questReward(quest(), '2027-02-01')).toMatchObject({ xp: 300, onTime: true })
    expect(questReward(quest(), '2027-04-01')).toMatchObject({ xp: 200, onTime: false })
  })
})

describe('settings', () => {
  it('drops invalid values', () => {
    expect(normalizeSettings({ heroModel: '../evil', targetWeightKg: 'abc', fatigueEnabled: 'yes' })).toEqual(DEFAULT_SETTINGS)
    expect(normalizeSettings({ heroModel: 'shibu', targetWeightKg: '75.04' })).toMatchObject({ heroModel: 'shibu', targetWeightKg: 75 })
  })
})

describe('public profile', () => {
  const data: GameData = {
    achievements: [
      {
        id: 'a1',
        title: 'Secret thing',
        description: 'details',
        category: 'LEARNING',
        size: 'SMALL',
        date: '2026-12-01',
        proofUrl: 'https://x.test',
        visibility: 'SECRET',
        xp: 10,
        statXp: { STR: 0, VIT: 0, INT: 10, LANG: 0, RANK: 0 },
        createdAt: '2026-12-01T00:00:00Z',
      },
    ],
    quests: [quest({ measurementType: 'WEIGHT', startValue: 90, targetValue: 85 }), quest({ id: 'q2', status: 'ABANDONED' })],
    measurements: [m('WEIGHT', 90, '2026-01-01'), m('WEIGHT', 85, '2026-06-01')],
    settings: { ...DEFAULT_SETTINGS, targetWeightKg: 80 },
  }

  it('redacts secrets and hides private measurements but keeps the growth', () => {
    const p = toPublicProfile(data)
    expect(p.achievements[0]).toMatchObject({ title: 'Secret quest', description: null, proofUrl: null, xp: 10, redacted: true })
    expect(p.measurements).toEqual([])
    expect(p.settings.targetWeightKg).toBeNull()
    expect(p.quests).toHaveLength(1)
    expect(p.quests[0]).toMatchObject({ startValue: null, targetValue: null })
    expect(p.derived?.measuredGrowth.lean).toBeCloseTo(0.5)
  })

  it('shares measurements when the owner allows it', () => {
    const p = toPublicProfile({ ...data, settings: { ...data.settings, publicMeasurements: true } })
    expect(p.measurements).toHaveLength(2)
    expect(p.quests[0].targetValue).toBe(85)
  })
})
