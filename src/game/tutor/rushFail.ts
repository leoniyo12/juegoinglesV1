import type * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import { CORRECTION_MS, showCorrection } from './feedback'

export function showRushFailure(
  scene: Phaser.Scene,
  phrase: { english: string; spanish: string },
  round: number,
  wordIds: string[],
) {
  gameEvents.emit(GameEvent.RushPause)
  showCorrection(scene, phrase.english, phrase.spanish, CORRECTION_MS)
  scene.time.delayedCall(CORRECTION_MS, () => {
    gameEvents.emit(GameEvent.RushResume)
    gameEvents.emit(GameEvent.MicroResult, {
      won: false,
      round,
      wordIds,
    })
  })
}
