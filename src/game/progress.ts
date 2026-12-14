import { vocabulary } from '../data/vocabulary'
import type { ReviewWord, VocabWord, WordStats } from '../types'

const STORAGE_KEY = 'juegoingles:progress'
const LEGACY_KEY = 'juegoingles:seen-words'

interface StoredProgress {
  version: number
  words: Record<string, WordStats>
}

function createEmpty(): StoredProgress {
  return { version: 1, words: {} }
}

function sanitizeStats(value: unknown): WordStats {
  if (!value || typeof value !== 'object') {
    return { hits: 0, errors: 0 }
  }
  const record = value as { hits?: unknown; errors?: unknown }
  const hits =
    typeof record.hits === 'number' && Number.isFinite(record.hits)
      ? Math.max(0, Math.floor(record.hits))
      : 0
  const errors =
    typeof record.errors === 'number' && Number.isFinite(record.errors)
      ? Math.max(0, Math.floor(record.errors))
      : 0
  return { hits, errors }
}

function parseProgress(raw: string): StoredProgress | null {
  try {
    const parsed = JSON.parse(raw) as { words?: unknown }
    if (!parsed || typeof parsed !== 'object' || !parsed.words || typeof parsed.words !== 'object') {
      return null
    }
    const words: Record<string, WordStats> = {}
    for (const [id, value] of Object.entries(parsed.words as Record<string, unknown>)) {
      words[id] = sanitizeStats(value)
    }
    return { version: 1, words }
  } catch {
    return null
  }
}

function parseLegacy(raw: string): StoredProgress | null {
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return null
    }
    const words: Record<string, WordStats> = {}
    for (const id of parsed) {
      if (typeof id === 'string') {
        words[id] = { hits: 0, errors: 0 }
      }
    }
    return { version: 1, words }
  } catch {
    return null
  }
}

function loadProgress(): StoredProgress {
  if (typeof localStorage === 'undefined') {
    return createEmpty()
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = parseProgress(raw)
      if (parsed) {
        return parsed
      }
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const migrated = parseLegacy(legacy)
      if (migrated) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated))
        return migrated
      }
    }
  } catch {
    return createEmpty()
  }
  return createEmpty()
}

const state = loadProgress()

function persist(): void {
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    return
  }
}

function ensureRecord(id: string): WordStats {
  const existing = state.words[id]
  if (existing) {
    return existing
  }
  const created: WordStats = { hits: 0, errors: 0 }
  state.words[id] = created
  return created
}

export function clearProgress(): void {
  state.words = {}
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    return
  }
}

export function markWordSeen(id: string): void {
  if (state.words[id]) {
    return
  }
  state.words[id] = { hits: 0, errors: 0 }
  persist()
}

export function hasSeenWord(id: string): boolean {
  return Boolean(state.words[id])
}

export function getSeenWords(): VocabWord[] {
  return vocabulary.filter((word) => Boolean(state.words[word.id]))
}

export function recordHit(id: string): void {
  const stats = ensureRecord(id)
  stats.hits += 1
  persist()
}

export function recordError(id: string): void {
  const stats = ensureRecord(id)
  stats.errors += 1
  persist()
}

export function getWordStats(id: string): WordStats {
  const stats = state.words[id]
  return stats ? { hits: stats.hits, errors: stats.errors } : { hits: 0, errors: 0 }
}

export function getWordWeight(id: string): number {
  const stats = state.words[id]
  if (!stats) {
    return 2
  }
  return Math.max(1, 1 + stats.errors * 3)
}

export function pickWeightedWord(
  pool: VocabWord[],
  excludeId?: string,
): VocabWord | null {
  if (pool.length === 0) {
    return null
  }
  const filtered = excludeId ? pool.filter((word) => word.id !== excludeId) : pool
  const candidates = filtered.length > 0 ? filtered : pool
  const weights = candidates.map((word) => getWordWeight(word.id))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let roll = Math.random() * total

  for (let index = 0; index < candidates.length; index += 1) {
    roll -= weights[index]
    if (roll <= 0) {
      return candidates[index]
    }
  }

  return candidates[candidates.length - 1]
}

export function pickWeightedMany(pool: VocabWord[], count: number): VocabWord[] {
  const chosen: VocabWord[] = []
  const used = new Set<string>()
  const limit = Math.min(count, new Set(pool.map((word) => word.id)).size)

  while (chosen.length < limit) {
    const remaining = pool.filter((word) => !used.has(word.id))
    const pick = pickWeightedWord(remaining)
    if (!pick) {
      break
    }
    chosen.push(pick)
    used.add(pick.id)
  }

  return chosen
}

export function getReviewWordsFor(ids: Iterable<string>, limit = 6): ReviewWord[] {
  const unique = [...new Set(ids)]
  return unique
    .map((id) => {
      const word = vocabulary.find((entry) => entry.id === id)
      if (!word) {
        return null
      }
      const stats = state.words[id] ?? { hits: 0, errors: 0 }
      return { ...word, hits: stats.hits, errors: stats.errors }
    })
    .filter((word): word is ReviewWord => Boolean(word))
    .sort((a, b) => b.errors - a.errors || a.hits - b.hits)
    .slice(0, limit)
}
