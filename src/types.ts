export type VocabularyPack =
  | 'food'
  | 'animals'
  | 'home'
  | 'clothing'
  | 'colors'
  | 'nature'
  | 'body'
  | 'actions'
  | 'legacy'

export type WherePack = 'animals' | 'home' | 'nature'

export interface VocabWord {
  id: string
  english: string
  spanish: string
  emoji: string
  pack: VocabularyPack
  countable?: boolean
  pair?: boolean
  color?: string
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
