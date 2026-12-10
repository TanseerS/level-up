import { isCategory, isSize, isVisibility, type Category, type Size, type Visibility } from './engine'

export type AchievementInput = {
  title: string
  description?: string | null
  category: Category
  size: Size
  /** Calendar date, YYYY-MM-DD. */
  date: string
  proofUrl?: string | null
  visibility: Visibility
}

export const LIMITS = { title: 120, description: 1000, proofUrl: 500 }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value)
    return u.protocol === 'https:' || u.protocol === 'http:'
  } catch {
    return false
  }
}

export type ValidationResult = { ok: true; value: AchievementInput } | { ok: false; errors: Record<string, string> }

/** Validate and normalise untrusted achievement input (used by the form and the Lambda). */
export function validateAchievementInput(raw: Record<string, unknown>, now: Date = new Date()): ValidationResult {
  const errors: Record<string, string> = {}

  const title = typeof raw.title === 'string' ? raw.title.trim() : ''
  if (!title) errors.title = 'Give your achievement a name.'
  else if (title.length > LIMITS.title) errors.title = `Keep it under ${LIMITS.title} characters.`

  const description = typeof raw.description === 'string' ? raw.description.trim() : ''
  if (description.length > LIMITS.description) errors.description = `Keep it under ${LIMITS.description} characters.`

  if (!isCategory(raw.category)) errors.category = 'Pick a category.'
  if (!isSize(raw.size)) errors.size = 'Pick a size.'
  const visibility = raw.visibility ?? 'PUBLIC'
  if (!isVisibility(visibility)) errors.visibility = 'Pick public or secret.'

  const date = typeof raw.date === 'string' ? raw.date : ''
  if (!isValidDate(date)) errors.date = 'Use a valid date.'
  else {
    // Allow one day of slack for time zones.
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    if (date > tomorrow) errors.date = "Can't log achievements from the future."
  }

  const proofUrl = typeof raw.proofUrl === 'string' ? raw.proofUrl.trim() : ''
  if (proofUrl && (!isHttpUrl(proofUrl) || proofUrl.length > LIMITS.proofUrl)) errors.proofUrl = 'Use a full http(s) link.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    value: {
      title,
      description: description || null,
      category: raw.category as Category,
      size: raw.size as Size,
      date,
      proofUrl: proofUrl || null,
      visibility: visibility as Visibility,
    },
  }
}
