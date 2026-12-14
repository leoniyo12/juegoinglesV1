import { getReviewWordsFor, recordError, recordHit } from '../progress'
import type { ReviewWord, VocabWord } from '../../types'
import type { RushMicroInput } from './types'

export const RUSH_MAX_LIVES = 3
export const RUSH_MAX_SPEED = 2
export const RUSH_START_DURATION = 8000
export const RUSH_MIN_DURATION = 4000

export interface RushOutcome {
  gameOver: boolean
}

export class RushManager {
  lives = RUSH_MAX_LIVES
  score = 0
  round = 0
  wins = 0
  losses = 0
  speedLevel = 0
  speed = 1
  private pool: VocabWord[]
  private sessionErrors = new Set<string>()

  constructor(pool: VocabWord[]) {
    this.pool = pool
  }

  get isGameOver(): boolean {
    return this.lives <= 0
  }

  prepareRound(): RushMicroInput {
    this.round += 1
    this.speedLevel = Math.floor((this.round - 1) / 3)
    this.speed = Math.min(RUSH_MAX_SPEED, 1 + this.speedLevel * 0.2)

    const durationMs = Math.max(
      RUSH_MIN_DURATION,
      RUSH_START_DURATION -
        (this.speed - 1) *
          ((RUSH_START_DURATION - RUSH_MIN_DURATION) / (RUSH_MAX_SPEED - 1)),
    )

    return {
      mode: 'rush',
      words: this.pool,
      speed: this.speed,
      durationMs: Math.round(durationMs),
      round: this.round,
    }
  }

  resolve(won: boolean, wordIds: string[] = []): RushOutcome {
    if (won) {
      this.wins += 1
      this.score += 100 + this.speedLevel * 25
      wordIds.forEach((id) => recordHit(id))
    } else {
      this.losses += 1
      this.lives -= 1
      wordIds.forEach((id) => {
        recordError(id)
        this.sessionErrors.add(id)
      })
    }

    return { gameOver: this.isGameOver }
  }

  getReviewWords(): ReviewWord[] {
    return getReviewWordsFor(this.sessionErrors)
  }
}
