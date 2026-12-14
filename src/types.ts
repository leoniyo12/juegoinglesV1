export type WordCategory = 'animals' | 'home' | 'nature'

export interface VocabWord {
  id: string
  english: string
  spanish: string
  emoji: string
  category?: WordCategory
  countable?: boolean
}

export interface WordStats {
  hits: number
  errors: number
}

export interface ReviewWord extends VocabWord {
  hits: number
  errors: number
}

export interface GameResult {
  minigameId: string
  score: number
  correct: number
  total: number
  message?: string
  durationMs?: number
  review?: ReviewWord[]
  bestScore?: number
  newRecord?: boolean
}
