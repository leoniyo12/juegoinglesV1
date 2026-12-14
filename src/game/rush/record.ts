export interface RushRecord {
  score: number
  wins: number
  total: number
  date: string
}

const RECORD_KEY = 'juegoingles:rush-record'

function sanitize(value: unknown): RushRecord | null {
  if (!value || typeof value !== 'object') {
    return null
  }
  const record = value as Record<string, unknown>
  const score =
    typeof record.score === 'number' && Number.isFinite(record.score)
      ? Math.max(0, Math.floor(record.score))
      : 0
  const wins =
    typeof record.wins === 'number' && Number.isFinite(record.wins)
      ? Math.max(0, Math.floor(record.wins))
      : 0
  const total =
    typeof record.total === 'number' && Number.isFinite(record.total)
      ? Math.max(0, Math.floor(record.total))
      : 0
  const date = typeof record.date === 'string' ? record.date : ''
  return { score, wins, total, date }
}

export function getRushRecord(): RushRecord | null {
  if (typeof localStorage === 'undefined') {
    return null
  }
  try {
    const raw = localStorage.getItem(RECORD_KEY)
    if (!raw) {
      return null
    }
    return sanitize(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearRushRecord(): void {
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.removeItem(RECORD_KEY)
  } catch {
    return
  }
}

export function saveRushRecord(
  score: number,
  wins: number,
  total: number,
): { record: RushRecord; isNewRecord: boolean } {
  const previous = getRushRecord()
  const candidate: RushRecord = {
    score: Math.max(0, Math.floor(score)),
    wins: Math.max(0, Math.floor(wins)),
    total: Math.max(0, Math.floor(total)),
    date: new Date().toISOString(),
  }

  const isNewRecord =
    !previous ||
    candidate.score > previous.score ||
    (candidate.score === previous.score && candidate.wins > previous.wins)

  const record = isNewRecord ? candidate : previous ?? candidate

  if (isNewRecord && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(record))
    } catch {
      return { record, isNewRecord }
    }
  }

  return { record, isNewRecord }
}
