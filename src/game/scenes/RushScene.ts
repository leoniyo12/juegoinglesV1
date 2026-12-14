import * as Phaser from 'phaser'
import { packLabels, vocabulary } from '../../data/vocabulary'
import { GameEvent, gameEvents } from '../events'
import { RUSH_MICROGAMES } from '../registry'
import { hasSeenWord, markWordSeen } from '../progress'
import { RushManager } from '../rush/RushManager'
import { saveRushRecord } from '../rush/record'
import { sfx } from '../sfx'
import { stopSpeaking } from '../speech'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import type { MinigameMeta } from '../registry'
import type {
  RushMicroInput,
  RushMicroResult,
  RushMicroStarted,
} from '../rush/types'
import type { GameResult, VocabWord } from '../../types'

export const RUSH_SCENE_KEY = 'RushScene'
export const RUSH_MINIGAME_ID = 'rush'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
const TRANSITION_MS = 430

interface MicroSelection {
  meta: MinigameMeta
  words: VocabWord[]
}

export class RushScene extends Phaser.Scene {
  private manager!: RushManager
  private currentMicro: MinigameMeta | null = null
  private currentInput: RushMicroInput | null = null
  private lastMicroKey = ''
  private bag: MinigameMeta[] = []
  private resolved = false
  private clockStarted = false
  private roundDeadline = 0
  private roundDuration = 0
  private fallbackTimer: Phaser.Time.TimerEvent | null = null
  private roundTimer: Phaser.Time.TimerEvent | null = null
  private transitionTimer: Phaser.Time.TimerEvent | null = null
  private transitionOverlay: Phaser.GameObjects.Container | null = null
  private presentationOverlay: Phaser.GameObjects.Container | null = null
  private ended = false
  private startedAt = 0
  private currentWordIds: string[] = []
  private currentPhrase: { english: string; spanish: string } | null = null
  private tutorPausedAt = 0
  private clockPaused = false
  private clockPausedRemaining = 0
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private roundText!: Phaser.GameObjects.Text
  private timerFill!: Phaser.GameObjects.Rectangle

  constructor() {
    super({ key: RUSH_SCENE_KEY })
  }

  create() {
    this.manager = new RushManager()

    this.currentMicro = null
    this.currentInput = null
    this.lastMicroKey = ''
    this.bag = []
    this.resolved = false
    this.clockStarted = false
    this.roundDeadline = 0
    this.roundDuration = 0
    this.fallbackTimer = null
    this.roundTimer = null
    this.transitionTimer = null
    this.transitionOverlay = null
    this.presentationOverlay = null
    this.ended = false
    this.startedAt = 0
    this.currentWordIds = []
    this.currentPhrase = null
    this.tutorPausedAt = 0
    this.clockPaused = false
    this.clockPausedRemaining = 0

    this.buildHud()
    gameEvents.on(GameEvent.MicroStarted, this.onMicroStarted, this)
    gameEvents.on(GameEvent.MicroResult, this.onMicroResult, this)
    gameEvents.on(GameEvent.RushPause, this.onRushPause, this)
    gameEvents.on(GameEvent.RushResume, this.onRushResume, this)
    this.events.once('shutdown', this.cleanup, this)
    this.events.once('destroy', () => {
      gameEvents.off(GameEvent.MicroStarted, this.onMicroStarted, this)
      gameEvents.off(GameEvent.MicroResult, this.onMicroResult, this)
      gameEvents.off(GameEvent.RushPause, this.onRushPause, this)
      gameEvents.off(GameEvent.RushResume, this.onRushResume, this)
    })

    this.beginRush()
  }

  update(time: number) {
    if (!this.clockStarted || this.resolved || this.ended || this.clockPaused) {
      return
    }

    const remaining = Math.max(0, this.roundDeadline - time)
    const ratio =
      this.roundDuration > 0
        ? Phaser.Math.Clamp(remaining / this.roundDuration, 0, 1)
        : 0

    this.timerFill.scaleX = ratio
    this.timerFill.setFillStyle(
      ratio > 0.5 ? 0x34d399 : ratio > 0.25 ? 0xfbbf24 : 0xef4444,
    )
  }

  private onMicroStarted(payload: RushMicroStarted) {
    if (!this.currentInput || this.ended) {
      return
    }
    if (payload.round !== this.currentInput.round) {
      return
    }
    if (payload.wordIds && payload.wordIds.length > 0) {
      this.currentWordIds = payload.wordIds
    }
    if (payload.phrase) {
      this.currentPhrase = payload.phrase
    }
    this.beginClock()
  }

  private onMicroResult(payload: RushMicroResult) {
    if (!this.currentInput || this.resolved || this.ended) {
      return
    }
    if (payload.round !== this.currentInput.round) {
      return
    }
    this.resolveRound(payload.won, payload.wordIds ?? this.currentWordIds)
  }

  private onRushPause() {
    if (!this.clockStarted || this.resolved || this.ended || this.clockPaused) {
      return
    }
    this.clockPaused = true
    this.clockPausedRemaining = Math.max(
      0,
      this.roundDeadline - this.game.loop.time,
    )
    this.roundTimer?.remove()
    this.roundTimer = null
  }

  private onRushResume() {
    if (!this.clockPaused) {
      return
    }
    this.clockPaused = false
    if (this.resolved || this.ended || !this.currentInput) {
      this.clockPausedRemaining = 0
      return
    }
    const remaining = this.clockPausedRemaining
    this.clockPausedRemaining = 0
    if (remaining <= 0) {
      this.resolveRound(false, this.currentWordIds, true)
      return
    }
    this.roundDeadline = this.game.loop.time + remaining
    this.roundTimer = this.time.delayedCall(remaining, () => {
      this.roundTimer = null
      this.resolveRound(false, this.currentWordIds, true)
    })
  }

  onTutorPause() {
    if (!this.clockStarted || this.resolved || this.ended || this.clockPaused) {
      return
    }
    if (this.tutorPausedAt === 0) {
      this.tutorPausedAt = this.game.loop.time
    }
  }

  onTutorResume() {
    if (this.tutorPausedAt === 0) {
      return
    }
    this.roundDeadline += this.game.loop.time - this.tutorPausedAt
    this.tutorPausedAt = 0
  }

  private beginRush() {
    this.startedAt = this.time.now
    this.updateHud()
    this.advanceRound()
  }

  private advanceRound() {
    if (this.ended) {
      return
    }
    if (this.manager.isGameOver || RUSH_MICROGAMES.length === 0) {
      this.finishRush()
      return
    }

    const selection = this.pickMicroWithWords()
    if (!selection) {
      this.finishRush()
      return
    }

    const unseen = selection.words.filter((word) => !hasSeenWord(word.id))
    const start = () => this.prepareAndLaunch(selection)

    if (unseen.length > 0) {
      this.showPresentation(unseen, start)
      return
    }

    start()
  }

  private pickMicroWithWords(): MicroSelection | null {
    for (let attempt = 0; attempt < RUSH_MICROGAMES.length; attempt += 1) {
      const meta = this.chooseMicro()
      const words = meta.rush ? meta.rush.selectWords(vocabulary) : []
      if (words.length > 0) {
        return { meta, words }
      }
    }
    return null
  }

  private chooseMicro(): MinigameMeta {
    if (this.bag.length === 0) {
      this.bag = Phaser.Utils.Array.Shuffle([...RUSH_MICROGAMES])
      if (this.bag.length > 1 && this.bag[0].sceneKey === this.lastMicroKey) {
        const swapIndex = 1 + Math.floor(Math.random() * (this.bag.length - 1))
        const first = this.bag[0]
        this.bag[0] = this.bag[swapIndex]
        this.bag[swapIndex] = first
      }
    }

    const meta = this.bag.shift()
    if (!meta) {
      return RUSH_MICROGAMES[0]
    }
    this.lastMicroKey = meta.sceneKey
    return meta
  }

  private prepareAndLaunch(selection: MicroSelection) {
    if (this.ended) {
      return
    }

    const input = this.manager.prepareRound(selection.words)
    this.currentMicro = selection.meta
    this.currentInput = input
    this.resolved = false
    this.clockStarted = false
    this.currentWordIds = []
    this.currentPhrase = null
    this.tutorPausedAt = 0
    this.clockPaused = false
    this.clockPausedRemaining = 0
    this.roundDuration = input.durationMs
    this.timerFill.scaleX = 1
    this.timerFill.setFillStyle(0x34d399)
    this.updateHud()

    this.showTransition(
      selection.meta.rush?.instruction ?? '¡Ya!',
      () => this.launchRound(selection.meta, input),
    )
  }

  private launchRound(meta: MinigameMeta, input: RushMicroInput) {
    if (this.ended) {
      return
    }

    this.scene.launch(meta.sceneKey, input)
    this.scene.bringToTop()
    this.fallbackTimer?.remove()
    this.fallbackTimer = this.time.delayedCall(1200, () => {
      this.fallbackTimer = null
      this.beginClock()
    })
  }

  private beginClock() {
    if (
      this.clockStarted ||
      this.resolved ||
      this.ended ||
      !this.currentInput
    ) {
      return
    }

    this.clockStarted = true
    this.fallbackTimer?.remove()
    this.fallbackTimer = null

    this.roundDuration = this.currentInput.durationMs
    this.roundDeadline = this.game.loop.time + this.roundDuration
    this.roundTimer?.remove()
    this.roundTimer = this.time.delayedCall(this.roundDuration, () => {
      this.roundTimer = null
      this.resolveRound(false, this.currentWordIds, true)
    })
  }

  private resolveRound(won: boolean, wordIds: string[], timedOut = false) {
    if (this.resolved || this.ended) {
      return
    }

    this.resolved = true
    this.clockPaused = false
    this.clockPausedRemaining = 0
    this.clearRoundTimers()
    this.stopCurrentMicro()

    const phrase = this.currentPhrase
    this.currentPhrase = null
    const outcome = this.manager.resolve(won, wordIds)
    this.updateHud()

    if (won) {
      sfx.success()
      this.cameras.main.flash(140, 60, 200, 140)
    } else {
      sfx.error()
      this.cameras.main.flash(180, 150, 20, 20)
      this.cameras.main.shake(220, 0.007)
    }

    const proceed = () => {
      if (this.ended) {
        return
      }
      if (outcome.gameOver) {
        this.finishRush()
        return
      }
      this.advanceRound()
    }

    if (!won && timedOut && phrase) {
      showCorrection(this, phrase.english, phrase.spanish, CORRECTION_MS, proceed)
      return
    }

    proceed()
  }

  private stopCurrentMicro() {
    const key = this.currentMicro?.sceneKey
    if (key) {
      this.scene.stop(key)
    }
    this.currentMicro = null
    this.currentInput = null
  }

  private clearRoundTimers() {
    this.fallbackTimer?.remove()
    this.fallbackTimer = null
    this.roundTimer?.remove()
    this.roundTimer = null
  }

  private finishRush() {
    if (this.ended) {
      return
    }

    this.ended = true
    this.resolved = true
    this.clearRoundTimers()
    this.transitionTimer?.remove()
    this.transitionTimer = null
    this.transitionOverlay?.destroy(true)
    this.transitionOverlay = null
    this.presentationOverlay?.destroy(true)
    this.presentationOverlay = null
    this.stopCurrentMicro()
    stopSpeaking()
    sfx.gameOver()
    this.cameras.main.shake(320, 0.011)
    this.heartsText.setText('🖤🖤🖤')

    const total = this.manager.wins + this.manager.losses
    const { record, isNewRecord } = saveRushRecord(
      this.manager.score,
      this.manager.wins,
      total,
    )

    const result: GameResult = {
      minigameId: RUSH_MINIGAME_ID,
      score: this.manager.score,
      correct: this.manager.wins,
      total,
      durationMs: Math.round(this.time.now - this.startedAt),
      message: this.buildFinalMessage(),
      review: this.manager.getReviewWords(),
      bestScore: record.score,
      newRecord: isNewRecord,
    }

    this.time.delayedCall(800, () => {
      gameEvents.emit(GameEvent.Complete, result)
    })
  }

  private buildFinalMessage(): string {
    const wins = this.manager.wins
    if (wins >= 12) {
      return `¡Rush dominado! ${wins} rondas ganadas. ⚡`
    }
    if (wins >= 6) {
      return `Buen Rush: ${wins} rondas ganadas. 🔥`
    }
    if (wins >= 1) {
      return `Aguantaste ${wins} ronda(s). El Rush sigue esperando. 😅`
    }
    return 'El Rush te ganó antes de empezar. Otra vez será. 💨'
  }

  private buildHud() {
    this.heartsText = this.add
      .text(30, 12, '', { fontFamily: EMOJI_FONT, fontSize: '24px' })
      .setDepth(100)

    this.scoreText = this.add
      .text(WIDTH - 30, 12, '0', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(1, 0)
      .setDepth(100)

    this.roundText = this.add
      .text(270, 14, 'Modo Rush', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#cbd5e1',
      })
      .setOrigin(0.5, 0)
      .setDepth(100)

    this.add
      .rectangle(30, 48, WIDTH - 60, 12, 0x0b1220)
      .setOrigin(0, 0.5)
      .setDepth(100)

    this.timerFill = this.add
      .rectangle(30, 48, WIDTH - 60, 12, 0x34d399)
      .setOrigin(0, 0.5)
      .setDepth(101)

    this.updateHud()
  }

  private updateHud() {
    const lives = Math.max(0, this.manager.lives)
    this.heartsText.setText('❤️'.repeat(lives) + '🖤'.repeat(3 - lives))
    this.scoreText.setText(String(this.manager.score))
    this.roundText.setText(
      this.manager.round > 0
        ? `Ronda ${this.manager.round} · x${this.manager.speed.toFixed(1)}`
        : 'Modo Rush',
    )
  }

  private showTransition(instruction: string, onDone: () => void) {
    this.transitionTimer?.remove()
    this.transitionOverlay?.destroy(true)

    const overlay = this.add.container(0, 0).setDepth(500)
    const bg = this.add
      .rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.92)
      .setInteractive()

    const text = this.add
      .text(270, 430, instruction, {
        fontFamily: FONT,
        fontSize: '64px',
        fontStyle: 'bold',
        color: '#fbbf24',
        align: 'center',
      })
      .setOrigin(0.5)
      .setScale(0.6)
      .setAlpha(0)

    const sub = this.add
      .text(
        270,
        520,
        `Ronda ${this.manager.round} · ${this.manager.lives} ❤️ · ${this.manager.score} pts`,
        {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#cbd5e1',
          align: 'center',
        },
      )
      .setOrigin(0.5)
      .setAlpha(0)

    overlay.add([bg, text, sub])
    this.transitionOverlay = overlay
    sfx.whoosh()

    this.tweens.add({
      targets: text,
      scale: 1.1,
      alpha: 1,
      duration: 160,
      ease: 'Back.out',
    })
    this.tweens.add({ targets: sub, alpha: 1, duration: 160 })

    this.transitionTimer = this.time.delayedCall(TRANSITION_MS, () => {
      this.transitionTimer = null
      this.tweens.add({
        targets: overlay,
        alpha: 0,
        duration: 120,
        onComplete: () => {
          if (this.transitionOverlay === overlay) {
            this.transitionOverlay = null
          }
          overlay.destroy(true)
        },
      })
      onDone()
    })
  }

  private showPresentation(words: VocabWord[], onStart: () => void) {
    const overlay = this.add.container(0, 0).setDepth(600)
    const bg = this.add
      .rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.97)
      .setInteractive()

    const title = this.add
      .text(270, 200, 'Palabras nuevas', {
        fontFamily: FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const subtitle = this.add
      .text(270, 255, 'Van a aparecer en esta ronda. Sin prisa.', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5)

    overlay.add([bg, title, subtitle])

    const startY = 340
    const chipHeight = 78
    const gap = 12

    words.forEach((word, index) => {
      const y = startY + index * (chipHeight + gap)
      const chip = this.add.rectangle(270, y, 440, chipHeight, 0x16233b, 1)
      chip.setStrokeStyle(2, 0x3b4d6b)
      const icon: Phaser.GameObjects.GameObject = word.color
        ? this.add.circle(
            85,
            y,
            16,
            Number.parseInt(word.color.slice(1), 16),
          )
        : this.add
            .text(85, y, word.emoji, {
              fontFamily: EMOJI_FONT,
              fontSize: '38px',
            })
            .setOrigin(0.5)
      const english = this.add
        .text(130, y - 12, word.english, {
          fontFamily: FONT,
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#e6edf7',
        })
        .setOrigin(0, 0.5)
      const detail = `${word.spanish} · ${packLabels[word.pack]}`
      const spanish = this.add
        .text(130, y + 16, detail, {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#94a3b8',
        })
        .setOrigin(0, 0.5)
      overlay.add([chip, icon, english, spanish])
    })

    const buttonBg = this.add.rectangle(270, 760, 340, 74, 0x6366f1)
    const buttonText = this.add
      .text(270, 760, '⚡ ¡Entendido!', {
        fontFamily: FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    overlay.add([buttonBg, buttonText])

    let started = false
    const start = () => {
      if (started) {
        return
      }
      started = true
      words.forEach((word) => markWordSeen(word.id))
      this.presentationOverlay?.destroy(true)
      this.presentationOverlay = null
      onStart()
    }

    bg.once('pointerup', start)
    buttonBg.setInteractive({ useHandCursor: true })
    buttonBg.on('pointerup', start)
    buttonText.setInteractive({ useHandCursor: true })
    buttonText.on('pointerup', start)

    this.presentationOverlay = overlay
    sfx.pop()
  }

  private cleanup() {
    gameEvents.off(GameEvent.MicroStarted, this.onMicroStarted, this)
    gameEvents.off(GameEvent.MicroResult, this.onMicroResult, this)
    gameEvents.off(GameEvent.RushPause, this.onRushPause, this)
    gameEvents.off(GameEvent.RushResume, this.onRushResume, this)
    this.clearRoundTimers()
    this.transitionTimer?.remove()
    this.transitionTimer = null
    this.transitionOverlay?.destroy(true)
    this.transitionOverlay = null
    this.presentationOverlay?.destroy(true)
    this.presentationOverlay = null
    this.stopCurrentMicro()
    stopSpeaking()
  }
}
