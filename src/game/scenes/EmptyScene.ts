import * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import type { GameResult } from '../../types'

export const EMPTY_SCENE_KEY = 'EmptyScene'
export const EMPTY_MINIGAME_ID = 'empty'

export class EmptyScene extends Phaser.Scene {
  private startedAt = 0
  private finished = false

  constructor() {
    super({ key: EMPTY_SCENE_KEY })
  }

  create() {
    this.startedAt = this.time.now
    this.finished = false

    const { width, height } = this.scale
    const centerX = width / 2

    this.cameras.main.setBackgroundColor('#0b1220')

    this.add.text(centerX, height * 0.3, '🧪', { fontSize: '120px' }).setOrigin(0.5)

    this.add
      .text(centerX, height * 0.44, 'Escena vacía', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0.5)

    this.add
      .text(centerX, height * 0.52, 'Aquí irá tu primer minijuego', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '28px',
        color: '#94a3b8',
      })
      .setOrigin(0.5)

    this.createButton(centerX, height * 0.72, 'Terminar')
  }

  private createButton(x: number, y: number, label: string) {
    const button = this.add
      .rectangle(x, y, 320, 96, 0x6366f1)
      .setInteractive({ useHandCursor: true })

    const text = this.add
      .text(x, y, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })

    const handlePress = () => {
      this.tweens.add({
        targets: [button, text],
        scale: 0.95,
        duration: 90,
        yoyo: true,
        onComplete: () => this.finish(),
      })
    }

    button.on('pointerup', handlePress)
    text.on('pointerup', handlePress)
  }

  private finish() {
    if (this.finished) {
      return
    }
    this.finished = true

    const result: GameResult = {
      minigameId: EMPTY_MINIGAME_ID,
      score: 0,
      correct: 0,
      total: 0,
      durationMs: Math.round(this.time.now - this.startedAt),
      message: 'Escena de prueba completada. Todo listo para crear tu primer minijuego.',
    }

    gameEvents.emit(GameEvent.Complete, result)
  }
}
