import * as Phaser from 'phaser'
import { vocabularyByPack } from '../../data/vocabulary'
import { GameEvent, gameEvents } from '../events'
import {
  getReviewWordsFor,
  markWordSeen,
  pickWeightedWord,
  recordError,
  recordHit,
} from '../progress'
import {
  hasSpeechVoices,
  speakEnglish,
  stopSpeaking,
  unlockSpeech,
} from '../speech'
import { sfx } from '../sfx'
import { TutorSession } from '../tutor/TutorSession'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import { showRushFailure } from '../tutor/rushFail'
import { ACTION_SPANISH } from '../tutor/spanish'
import type { RushMicroInput } from '../rush/types'
import type { GameResult, VocabWord } from '../../types'

export const ACTION_SCENE_KEY = 'ActionScene'
export const ACTION_MINIGAME_ID = 'action'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const SOLO_LIVES = 3
const OBJECT = { x: 270, y: 500 }
const OBJECT_BOUNDS = new Phaser.Geom.Rectangle(180, 410, 180, 180)
const HOLD_MS = 850
const TAP_MS = 350

const HINTS: Record<string, string> = {
  tap: 'Toca el objeto',
  push: 'Empuja hacia arriba',
  pull: 'Jala hacia abajo',
  swipe: 'Desliza de lado a lado',
  hold: 'Mantén presionado',
  shake: 'Mueve de un lado a otro',
  spin: 'Gira el dedo en círculo',
}

const shownHints = new Set<string>()

export class ActionScene extends Phaser.Scene {
  private rush: RushMicroInput | null = null
  private action: VocabWord | null = null
  private orderText!: Phaser.GameObjects.Text
  private hintContainer: Phaser.GameObjects.Container | null = null
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private roundActive = false
  private orderStarted = false
  private rushResolved = false
  private soloLives = SOLO_LIVES
  private soloScore = 0
  private soloServed = 0
  private soloMistakes = 0
  private soloEnded = false
  private soloStartedAt = 0
  private soloErrors = new Set<string>()
  private lastActionId = ''
  private soloToast: Phaser.GameObjects.Text | null = null
  private pressing = false
  private startX = 0
  private startY = 0
  private startTime = 0
  private lastSampleX = 0
  private lastDir = 0
  private reversals = 0
  private angleSum = 0
  private lastAngle: number | null = null
  private lastX = 0
  private lastY = 0
  private holdTimer: Phaser.Time.TimerEvent | null = null
  private tutor!: TutorSession
  private feedbackActive = false

  constructor() {
    super({ key: ACTION_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.action = null
    this.hintContainer = null
    this.roundActive = false
    this.orderStarted = false
    this.rushResolved = false
    this.soloLives = SOLO_LIVES
    this.soloScore = 0
    this.soloServed = 0
    this.soloMistakes = 0
    this.soloEnded = false
    this.soloStartedAt = 0
    this.soloErrors.clear()
    this.lastActionId = ''
    this.soloToast = null
    this.pressing = false
    this.holdTimer = null
    this.feedbackActive = false
    this.tutor = new TutorSession(this, ACTION_MINIGAME_ID)
    this.resetGesture()

    this.buildBackground()
    this.buildObject()
    this.buildOrderUi()
    this.buildInput()

    this.events.once('shutdown', () => {
      this.holdTimer?.remove()
      this.holdTimer = null
      this.clearHint()
      stopSpeaking()
    })

    if (this.rush) {
      const word = this.rush.words[0]
      if (!word) {
        return
      }
      this.action = word
      this.showAction()
      this.speakAction()
      return
    }

    this.buildSoloHud()
    this.buildSoloIntro()
    this.tutor.initSolo()
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#0b1220')
    this.add.rectangle(270, 260, WIDTH, 520, 0x141d2e, 1).setDepth(-12)
    this.add.rectangle(270, 760, WIDTH, 400, 0x1f2937, 1).setDepth(-12)
    this.add.circle(OBJECT.x, OBJECT.y, 145, 0x6366f1, 0.12).setDepth(-10)
    this.add
      .text(270, 830, 'Haz el gesto sobre el objeto', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#cbd5e1',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
  }

  private buildObject() {
    const g = this.add.graphics().setDepth(10)
    g.fillStyle(0x6366f1, 1)
    g.lineStyle(4, 0x818cf8, 1)
    g.fillRoundedRect(OBJECT.x - 75, OBJECT.y - 75, 150, 150, 22)
    g.strokeRoundedRect(OBJECT.x - 75, OBJECT.y - 75, 150, 150, 22)
    g.fillStyle(0xfbbf24, 1)
    g.fillRect(OBJECT.x - 12, OBJECT.y - 75, 24, 150)
    g.fillRect(OBJECT.x - 75, OBJECT.y - 12, 150, 24)
    g.fillCircle(OBJECT.x - 20, OBJECT.y - 78, 18)
    g.fillCircle(OBJECT.x + 20, OBJECT.y - 78, 18)
    this.tweens.add({
      targets: g,
      scale: { from: 0.96, to: 1 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })
  }

  private buildOrderUi() {
    const bubble = this.add.graphics().setDepth(40)
    bubble.fillStyle(0xf8fafc, 1)
    bubble.fillRoundedRect(50, 80, WIDTH - 100, 104, 22)

    this.orderText = this.add
      .text(270, 132, '', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#0b1220',
        align: 'center',
        wordWrap: { width: WIDTH - 140, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(41)

    const buttonBg = this.add.rectangle(0, 0, 210, 46, 0x6366f1)
    const buttonLabel = this.add
      .text(0, 0, '🔊 Repetir', {
        fontFamily: FONT,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    const speak = this.add
      .container(270, 212, [buttonBg, buttonLabel])
      .setSize(210, 46)
      .setDepth(42)
    speak.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 210, 46),
      Phaser.Geom.Rectangle.Contains,
    )
    speak.on('pointerup', () => {
      if (this.action && hasSpeechVoices()) {
        sfx.click()
        speakEnglish(this.action.english)
      }
    })
  }

  private buildInput() {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.roundActive || !this.action || this.feedbackActive) {
        return
      }
      if (!Phaser.Geom.Rectangle.Contains(OBJECT_BOUNDS, pointer.x, pointer.y)) {
        return
      }
      this.beginGesture(pointer)
    })

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.pressing || !this.roundActive || !this.action || this.feedbackActive) {
        return
      }
      this.trackMove(pointer)
    })

    const end = (pointer: Phaser.Input.Pointer) => this.endGesture(pointer)
    this.input.on('pointerup', end)
    this.input.on('pointerupoutside', end)
  }

  private resetGesture() {
    this.pressing = false
    this.reversals = 0
    this.lastDir = 0
    this.angleSum = 0
    this.lastAngle = null
    this.lastX = 0
    this.lastY = 0
    this.lastSampleX = 0
    this.holdTimer?.remove()
    this.holdTimer = null
  }

  private beginGesture(pointer: Phaser.Input.Pointer) {
    this.pressing = true
    this.startX = pointer.x
    this.startY = pointer.y
    this.startTime = this.time.now
    this.lastX = pointer.x
    this.lastY = pointer.y
    this.lastSampleX = pointer.x
    this.lastDir = 0
    this.reversals = 0
    this.angleSum = 0
    this.lastAngle = null
    this.holdTimer?.remove()
    this.holdTimer = this.time.delayedCall(HOLD_MS, () => {
      this.holdTimer = null
      if (!this.pressing || !this.roundActive || !this.action) {
        return
      }
      if (this.action.id !== 'hold') {
        return
      }
      const movedX = Math.abs(this.lastX - this.startX)
      const movedY = Math.abs(this.lastY - this.startY)
      if (movedX < 30 && movedY < 30) {
        this.resolveGesture('hold')
      }
    })
  }

  private trackMove(pointer: Phaser.Input.Pointer) {
    const x = pointer.x
    const y = pointer.y

    const step = x - this.lastSampleX
    if (Math.abs(step) >= 6) {
      const dir = step > 0 ? 1 : -1
      if (this.lastDir !== 0 && dir !== this.lastDir) {
        this.reversals += 1
      }
      this.lastDir = dir
      this.lastSampleX = x
    }

    const dxc = x - OBJECT.x
    const dyc = y - OBJECT.y
    const distance = Math.hypot(dxc, dyc)
    if (distance >= 25) {
      const angle = Math.atan2(dyc, dxc)
      if (this.lastAngle !== null) {
        let delta = angle - this.lastAngle
        if (delta > Math.PI) {
          delta -= Math.PI * 2
        } else if (delta < -Math.PI) {
          delta += Math.PI * 2
        }
        this.angleSum += delta
      }
      this.lastAngle = angle
    } else {
      this.lastAngle = null
    }

    this.lastX = x
    this.lastY = y

    if (!this.action) {
      return
    }
    const id = this.action.id
    const dx = x - this.startX
    const dy = y - this.startY

    if (id === 'shake' && this.reversals >= 3) {
      this.resolveGesture('shake')
      return
    }
    if (id === 'spin' && Math.abs(this.angleSum) >= 4.6) {
      this.resolveGesture('spin')
      return
    }
    if (
      id === 'swipe' &&
      Math.abs(dx) >= 80 &&
      Math.abs(dx) > Math.abs(dy) * 1.2 &&
      this.reversals < 2
    ) {
      this.resolveGesture('swipe')
      return
    }
    if (id === 'push' && dy <= -70 && Math.abs(dy) > Math.abs(dx) * 0.8) {
      this.resolveGesture('push')
      return
    }
    if (id === 'pull' && dy >= 70 && Math.abs(dy) > Math.abs(dx) * 0.8) {
      this.resolveGesture('pull')
    }
  }

  private endGesture(pointer: Phaser.Input.Pointer) {
    const wasPressing = this.pressing
    this.pressing = false
    this.holdTimer?.remove()
    this.holdTimer = null
    if (!wasPressing || !this.roundActive || !this.action) {
      return
    }

    const gesture = this.classifyGesture(pointer)
    if (!gesture) {
      return
    }
    this.resolveGesture(gesture)
  }

  private classifyGesture(pointer: Phaser.Input.Pointer): string | null {
    const dx = pointer.x - this.startX
    const dy = pointer.y - this.startY
    const duration = this.time.now - this.startTime
    const movement = Math.max(Math.abs(dx), Math.abs(dy))

    if (this.reversals >= 3) {
      return 'shake'
    }
    if (Math.abs(this.angleSum) >= 4.6) {
      return 'spin'
    }
    if (Math.abs(dx) >= 70 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      return 'swipe'
    }
    if (dy <= -60 && Math.abs(dy) > Math.abs(dx) * 0.8) {
      return 'push'
    }
    if (dy >= 60 && Math.abs(dy) > Math.abs(dx) * 0.8) {
      return 'pull'
    }
    if (duration >= 800 && movement < 30) {
      return 'hold'
    }
    if (duration <= TAP_MS && movement < 25) {
      return 'tap'
    }
    return null
  }

  private resolveGesture(gestureId: string) {
    if (!this.roundActive || !this.action) {
      return
    }
    this.pressing = false
    this.holdTimer?.remove()
    this.holdTimer = null

    const correct = gestureId === this.action.id
    if (this.rush) {
      this.finishRush(correct)
      return
    }
    if (correct) {
      this.succeedSolo()
    } else {
      this.mistakeSolo()
    }
  }

  private showAction() {
    if (!this.action) {
      return
    }
    const title =
      this.action.english.charAt(0).toUpperCase() +
      this.action.english.slice(1)
    this.orderText.setText(title)
    this.clearHint()
    if (!shownHints.has(this.action.id)) {
      shownHints.add(this.action.id)
      this.showHint(this.action)
    }
    this.resetGesture()
    this.roundActive = false
    this.orderStarted = false
    this.clearSoloToast()
    markWordSeen(this.action.id)
  }

  private showHint(action: VocabWord) {
    const container = this.add.container(270, 700).setDepth(60)
    const width = 460
    const height = 66
    const bg = this.add.graphics()
    bg.fillStyle(0x111c31, 0.98)
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 18)
    bg.lineStyle(2, 0x818cf8, 0.8)
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 18)
    const text = this.add
      .text(
        0,
        0,
        `${action.emoji} ${HINTS[action.id] ?? action.spanish}`,
        {
          fontFamily: FONT,
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#e6edf7',
          align: 'center',
          wordWrap: { width: width - 30, useAdvancedWrap: true },
        },
      )
      .setOrigin(0.5)
    container.add([bg, text])
    this.hintContainer = container
  }

  private clearHint() {
    if (!this.hintContainer) {
      return
    }
    this.hintContainer.destroy(true)
    this.hintContainer = null
  }

  private speakAction() {
    const action = this.action
    if (!action) {
      return
    }
    const start = () => {
      if (this.orderStarted || this.soloEnded) {
        return
      }
      this.orderStarted = true
      this.roundActive = true
      if (this.rush) {
        const title =
          action.english.charAt(0).toUpperCase() + action.english.slice(1)
        gameEvents.emit(GameEvent.MicroStarted, {
          round: this.rush.round,
          wordIds: [action.id],
          phrase: {
            english: title,
            spanish: ACTION_SPANISH[action.id] ?? action.spanish,
          },
        })
      }
    }
    if (!hasSpeechVoices()) {
      start()
      return
    }
    speakEnglish(action.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private succeedSolo() {
    if (!this.action) {
      return
    }
    this.roundActive = false
    this.soloServed += 1
    this.soloScore += 100
    recordHit(this.action.id)
    this.tutor.notifyRoundCompleted()
    sfx.success()
    this.cameras.main.flash(130, 60, 200, 140)
    this.showSoloToast('¡Muy bien! +100', '#15803d')
    this.updateSoloHud()
    this.time.delayedCall(700, () => this.startNextSoloAction())
  }

  private mistakeSolo() {
    if (this.soloEnded || !this.action) {
      return
    }
    this.soloLives -= 1
    this.soloMistakes += 1
    recordError(this.action.id)
    this.soloErrors.add(this.action.id)
    sfx.error()
    this.cameras.main.flash(160, 150, 20, 20)
    this.cameras.main.shake(180, 0.006)
    this.showSoloToast('¡Ese no era el gesto! 💥', '#b91c1c')
    this.updateSoloHud()
    const title =
      this.action.english.charAt(0).toUpperCase() +
      this.action.english.slice(1)
    this.feedbackActive = true
    this.pressing = false
    this.holdTimer?.remove()
    this.holdTimer = null
    showCorrection(
      this,
      title,
      ACTION_SPANISH[this.action.id] ?? this.action.spanish,
      CORRECTION_MS,
      () => {
        this.feedbackActive = false
      },
    )
    if (this.soloLives <= 0) {
      this.roundActive = false
      this.time.delayedCall(CORRECTION_MS + 400, () => this.endSolo())
    }
  }

  private finishRush(won: boolean) {
    if (!this.rush || !this.action || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    if (!won) {
      const action = this.action
      const title =
        action.english.charAt(0).toUpperCase() + action.english.slice(1)
      showRushFailure(
        this,
        {
          english: title,
          spanish: ACTION_SPANISH[action.id] ?? action.spanish,
        },
        this.rush.round,
        [action.id],
      )
      return
    }
    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds: [this.action.id],
    })
  }

  private buildSoloHud() {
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
    this.updateSoloHud()
  }

  private updateSoloHud() {
    const lives = Math.max(0, this.soloLives)
    this.heartsText.setText('❤️'.repeat(lives) + '🖤'.repeat(SOLO_LIVES - lives))
    this.scoreText.setText(String(this.soloScore))
  }

  private buildSoloIntro() {
    const overlay = this.add.container(0, 0).setDepth(1000)
    const bg = this.add
      .rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.97)
      .setInteractive()
    const title = this.add
      .text(270, 230, '🎮 ¡Haz esto!', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)
    const lines = [
      'Escucha el verbo y haz el gesto.',
      'Toca, empuja, jala, desliza, sostén, sacude o gira.',
      'Tienes 3 vidas.',
    ].map((line, index) =>
      this.add
        .text(270, 340 + index * 44, line, {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 440 },
        })
        .setOrigin(0.5),
    )
    const buttonBg = this.add.rectangle(270, 600, 360, 78, 0x6366f1)
    const buttonText = this.add
      .text(270, 600, '🎤 Toca para empezar', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    const note = this.add
      .text(
        270,
        680,
        hasSpeechVoices()
          ? 'El sonido se activa con este toque.'
          : 'Sin voz: lee el verbo en pantalla.',
        {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#94a3b8',
          align: 'center',
          wordWrap: { width: 420 },
        },
      )
      .setOrigin(0.5)
    overlay.add([bg, title, ...lines, buttonBg, buttonText, note])

    let started = false
    const start = () => {
      if (started) {
        return
      }
      started = true
      unlockSpeech()
      overlay.destroy(true)
      this.startSoloGame()
    }
    bg.once('pointerup', start)
    buttonBg.setInteractive({ useHandCursor: true })
    buttonBg.on('pointerup', start)
    buttonText.setInteractive({ useHandCursor: true })
    buttonText.on('pointerup', start)
  }

  private startSoloGame() {
    this.soloStartedAt = this.time.now
    this.soloLives = SOLO_LIVES
    this.soloScore = 0
    this.soloServed = 0
    this.soloMistakes = 0
    this.soloEnded = false
    this.soloErrors.clear()
    this.lastActionId = ''
    this.updateSoloHud()
    this.startNextSoloAction()
  }

  private startNextSoloAction() {
    if (this.soloEnded) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloAction())
  }

  private beginSoloAction() {
    if (this.soloEnded) {
      return
    }
    const pool = this.tutor.pool(vocabularyByPack.actions)
    const action = pickWeightedWord(pool, this.lastActionId) ?? pool[0]
    this.action = action
    this.lastActionId = action.id
    this.showAction()
    this.speakAction()
  }

  private endSolo() {
    if (this.soloEnded) {
      return
    }
    this.soloEnded = true
    this.roundActive = false
    this.holdTimer?.remove()
    this.holdTimer = null
    stopSpeaking()
    sfx.gameOver()
    this.cameras.main.shake(300, 0.01)
    this.clearSoloToast()
    const result: GameResult = {
      minigameId: ACTION_MINIGAME_ID,
      score: this.soloScore,
      correct: this.soloServed,
      total: this.soloServed + this.soloMistakes,
      durationMs: Math.round(this.time.now - this.soloStartedAt),
      message: this.buildSoloMessage(),
      review: getReviewWordsFor(this.soloErrors),
    }
    this.time.delayedCall(900, () => {
      gameEvents.emit(GameEvent.Complete, result)
    })
  }

  private buildSoloMessage(): string {
    if (this.soloServed >= 10) {
      return `¡Coordinación total! ${this.soloServed} gestos. 🎉`
    }
    if (this.soloServed >= 5) {
      return `Buen ritmo: ${this.soloServed} gestos correctos. ⚡`
    }
    if (this.soloServed >= 1) {
      return `Hiciste ${this.soloServed} gesto(s). Sigue practicando. 😊`
    }
    return 'Los gestos te ganaron esta vez. ¡Otra vez! 💥'
  }

  private showSoloToast(message: string, background: string) {
    this.clearSoloToast()
    const toast = this.add
      .text(270, 285, message, {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#ffffff',
        align: 'center',
        backgroundColor: background,
        padding: { left: 14, right: 14, top: 10, bottom: 10 },
        wordWrap: { width: 380, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setAlpha(0)
    this.soloToast = toast
    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 297,
      duration: 150,
      ease: 'Quad.out',
    })
    this.time.delayedCall(1000, () => {
      if (this.soloToast !== toast) {
        return
      }
      this.tweens.add({
        targets: toast,
        alpha: 0,
        y: 310,
        duration: 220,
        onComplete: () => {
          if (this.soloToast === toast) {
            this.soloToast = null
          }
          toast.destroy()
        },
      })
    })
  }

  private clearSoloToast() {
    if (!this.soloToast) {
      return
    }
    this.tweens.killTweensOf(this.soloToast)
    this.soloToast.destroy()
    this.soloToast = null
  }
}
