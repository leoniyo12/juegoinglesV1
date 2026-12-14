import type { VocabWord } from '../../types'

export interface RushMicroInput {
  mode: 'rush'
  words: VocabWord[]
  speed: number
  durationMs: number
  round: number
}

export interface RushMicroStarted {
  round: number
  wordIds?: string[]
  phrase?: { english: string; spanish: string }
}

export interface RushMicroResult {
  won: boolean
  round: number
  wordIds?: string[]
}

export interface RushMicroMeta {
  instruction: string
  selectWords: (vocabulary: VocabWord[]) => VocabWord[]
}
