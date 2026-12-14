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
import { bodyPhraseSpanish } from '../tutor/spanish'
import type { RushMicroInput } from '../rush/types'
import type { GameResult, VocabWord } from '../../types'

export const BODY_SCENE_KEY = 'BodyScene'
export const BODY_MINIGAME_ID = 'body'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const SOLO_LIVES = 3

interface BodyZone {
  partId: string
  bounds: Phaser.Geom.Rectangle
}

const ZONES: BodyZone[] = [
  { partId: 'head', bounds: new Phaser.Geom.Rectangle(220, 258, 100, 48) },
  { partId: 'eye', bounds: new Phaser.Geom.Rectangle(232, 322, 76, 26) },
  { partId: 'ear', bounds: new Phaser.Geom.Rectangle(190, 328, 30, 36) },
  { partId: 'ear', bounds: new Phaser.Geom.Rectangle(320, 328, 30, 36) },
  { partId: 'mouth', bounds: new Phaser.Geom.Rectangle(240, 370, 60, 22) },
  { partId: 'arm', bounds: new Phaser.Geom.Rectangle(135, 435, 40, 80) },
  { partId: 'arm', bounds: new Phaser.Geom.Rectangle(365, 435, 40, 80) },
  { partId: 'hand', bounds: new Phaser.Geom.Rectangle(133, 540, 44, 44) },
  { partId: 'hand', bounds: new Phaser.Geom.Rectangle(363, 540, 44, 44) },
  { partId: 'stomach', bounds: new Phaser.Geom.Rectangle(228, 480, 84, 66) },
  { partId: 'leg', bounds: new Phaser.Geom.Rectangle(203, 585, 44, 80) },
  { partId: 'leg', bounds: new Phaser.Geom.Rectangle(293, 585, 44, 80) },
  { partId: 'knee', bounds: new Phaser.Geom.Rectangle(201, 668, 48, 44) },
  { partId: 'knee', bounds: new Phaser.Geom.Rectangle(291, 668, 48, 44) },
  { partId: 'foot', bounds: new Phaser.Geom.Rectangle(196, 732, 58, 34) },
  { partId: 'foot', bounds: new Phaser.Geom.Rectangle(286, 732, 58, 34) },
]

export class BodyScene extends Phaser.Scene {
  private rush: RushMicroInput | null = null
  private part: VocabWord | null = null
  private orderText!: Phaser.GameObjects.Text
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
  private lastPartId = ''
  private soloToast: Phaser.GameObjects.Text | null = null
  private tutor!: TutorSession
  private feedbackActive = false

  constructor() {
    super({ key: BODY_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.part = null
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
    this.lastPartId = ''
    this.soloToast = null
    this.feedbackActive = false
    this.tutor = new TutorSession(this, BODY_MINIGAME_ID)

    this.buildBackground()
    this.buildPatient()
    this.buildOrderUi()
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.handleTap(pointer.x, pointer.y)
    })

    this.events.once('shutdown', () => {
      stopSpeaking()
    })

    if (this.rush) {
      const word = this.rush.words[0]
      if (!word) {
        return
      }
      this.part = word
      this.showPart()
      this.speakPart()
      return
    }

    this.buildSoloHud()
    this.buildSoloIntro()
    this.tutor.initSolo()
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#0b1220')
    this.add.rectangle(270, 250, WIDTH, 500, 0x1b2333, 1).setDepth(-12)
    this.add.rectangle(270, 760, WIDTH, 400, 0x1f2937, 1).setDepth(-12)
    this.add.rectangle(270, 500, WIDTH, 6, 0x0b1220, 1).setDepth(-11)
    this.add
      .text(480, 250, '🩺', { fontFamily: EMOJI_FONT, fontSize: '58px' })
      .setOrigin(0.5)
      .setDepth(-10)
    this.add
      .text(480, 340, '🏥', { fontFamily: EMOJI_FONT, fontSize: '44px' })
      .setOrigin(0.5)
      .setDepth(-10)
  }

  private buildPatient() {
    const g = this.add.graphics().setDepth(10)
    const skin = 0xfcd5b8
    const gown = 0x93c5fd
    const pants = 0x1e3a8a
    const hair = 0x4b2e1f
    g.fillStyle(skin, 1)
    g.lineStyle(3, 0x7c4a2d, 0.6)
    g.fillCircle(270, 330, 72)
    g.strokeCircle(270, 330, 72)
    g.fillStyle(hair, 1)
    g.fillEllipse(270, 286, 132, 62)
    g.fillStyle(skin, 1)
    g.fillCircle(195, 340, 14)
    g.fillCircle(345, 340, 14)
    g.fillStyle(0x1f2937, 1)
    g.fillCircle(250, 335, 7)
    g.fillCircle(290, 335, 7)
    g.fillStyle(0x9f1239, 1)
    g.fillRoundedRect(253, 376, 34, 10, 4)
    g.fillStyle(skin, 1)
    g.fillRect(255, 392, 30, 30)
    g.fillStyle(gown, 1)
    g.fillRoundedRect(170, 405, 200, 160, 24)
    g.fillStyle(skin, 1)
    g.fillRoundedRect(138, 410, 34, 150, 16)
    g.fillRoundedRect(368, 410, 34, 150, 16)
    g.fillCircle(155, 568, 20)
    g.fillCircle(385, 568, 20)
    g.fillStyle(pants, 1)
    g.fillRoundedRect(203, 560, 44, 150, 16)
    g.fillRoundedRect(293, 560, 44, 150, 16)
    g.fillStyle(skin, 1)
    g.fillCircle(225, 690, 22)
    g.fillCircle(315, 690, 22)
    g.fillRoundedRect(196, 731, 58, 28, 10)
    g.fillRoundedRect(286, 731, 58, 28, 10)
    this.add
      .text(270, 840, 'Toca la parte que le duele', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#cbd5e1',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
  }

  private buildOrderUi() {
    const bubble = this.add.graphics().setDepth(40)
    bubble.fillStyle(0xf8fafc, 1)
    bubble.fillRoundedRect(50, 80, WIDTH - 100, 104, 22)

    this.orderText = this.add
      .text(270, 132, '', {
        fontFamily: FONT,
        fontSize: '30px',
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
      if (this.part && hasSpeechVoices()) {
        sfx.click()
        speakEnglish(`My ${this.part.english} hurts.`)
      }
    })
  }

  private showPart() {
    if (!this.part) {
      return
    }
    this.orderText.setText(`My ${this.part.english} hurts.`)
    this.roundActive = false
    this.orderStarted = false
    markWordSeen(this.part.id)
    this.clearSoloToast()
  }

  private speakPart() {
    const part = this.part
    if (!part) {
      return
    }
    const text = `My ${part.english} hurts.`
    const start = () => {
      if (this.orderStarted || this.soloEnded) {
        return
      }
      this.orderStarted = true
      this.roundActive = true
      if (this.rush) {
        gameEvents.emit(GameEvent.MicroStarted, {
          round: this.rush.round,
          wordIds: [part.id],
          phrase: {
            english: text,
            spanish: bodyPhraseSpanish(part),
          },
        })
      }
    }
    if (!hasSpeechVoices()) {
      start()
      return
    }
    speakEnglish(text, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private handleTap(x: number, y: number) {
    if (!this.roundActive || !this.part || this.feedbackActive) {
      return
    }
    const zone = ZONES.find((entry) =>
      Phaser.Geom.Rectangle.Contains(entry.bounds, x, y),
    )
    if (!zone) {
      return
    }
    const correct = zone.partId === this.part.id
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

  private succeedSolo() {
    if (!this.part) {
      return
    }
    this.roundActive = false
    this.soloServed += 1
    this.soloScore += 100
    recordHit(this.part.id)
    this.tutor.notifyRoundCompleted()
    sfx.success()
    this.cameras.main.flash(130, 60, 200, 140)
    this.showSoloToast('¡Curado! +100', '#15803d')
    this.updateSoloHud()
    this.time.delayedCall(700, () => this.startNextSoloPart())
  }

  private mistakeSolo() {
    if (this.soloEnded || !this.part) {
      return
    }
    this.soloLives -= 1
    this.soloMistakes += 1
    recordError(this.part.id)
    this.soloErrors.add(this.part.id)
    sfx.error()
    this.cameras.main.flash(160, 150, 20, 20)
    this.cameras.main.shake(180, 0.006)
    this.showSoloToast('¡Ahí no le duele! 💥', '#b91c1c')
    this.updateSoloHud()
    this.feedbackActive = true
    showCorrection(
      this,
      `My ${this.part.english} hurts.`,
      bodyPhraseSpanish(this.part),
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
    if (!this.rush || !this.part || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    if (!won) {
      const part = this.part
      showRushFailure(
        this,
        {
          english: `My ${part.english} hurts.`,
          spanish: bodyPhraseSpanish(part),
        },
        this.rush.round,
        [part.id],
      )
      return
    }
    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds: [this.part.id],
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
      .text(270, 260, '🩺 Doctor exprés', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)
    const lines = [
      'El paciente dice qué le duele.',
      'Toca esa parte del cuerpo.',
      'Tienes 3 vidas.',
    ].map((line, index) =>
      this.add
        .text(270, 360 + index * 42, line, {
          fontFamily: FONT,
          fontSize: '21px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 420 },
        })
        .setOrigin(0.5),
    )
    const buttonBg = this.add.rectangle(270, 610, 360, 78, 0x6366f1)
    const buttonText = this.add
      .text(270, 610, '🎤 Toca para empezar', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    const note = this.add
      .text(
        270,
        690,
        hasSpeechVoices()
          ? 'El sonido se activa con este toque.'
          : 'Sin voz: lee el pedido en pantalla.',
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
    this.lastPartId = ''
    this.updateSoloHud()
    this.startNextSoloPart()
  }

  private startNextSoloPart() {
    if (this.soloEnded) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloPart())
  }

  private beginSoloPart() {
    if (this.soloEnded) {
      return
    }
    const pool = this.tutor.pool(vocabularyByPack.body)
    const part =
      pickWeightedWord(pool, this.lastPartId) ?? pool[0]
    this.part = part
    this.lastPartId = part.id
    this.showPart()
    this.speakPart()
  }

  private endSolo() {
    if (this.soloEnded) {
      return
    }
    this.soloEnded = true
    this.roundActive = false
    stopSpeaking()
    sfx.gameOver()
    this.cameras.main.shake(300, 0.01)
    this.clearSoloToast()
    const result: GameResult = {
      minigameId: BODY_MINIGAME_ID,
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
      return `¡Doctor estrella! ${this.soloServed} pacientes curados. 🩺`
    }
    if (this.soloServed >= 5) {
      return `Buen diagnóstico: ${this.soloServed} aciertos. 💊`
    }
    if (this.soloServed >= 1) {
      return `Curaste ${this.soloServed} paciente(s). Sigue practicando. 😊`
    }
    return 'El paciente salió corriendo. ¡Otra vez! 💨'
  }

  private showSoloToast(message: string, background: string) {
    this.clearSoloToast()
    const toast = this.add
      .text(270, 220, message, {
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
      y: 232,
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
        y: 245,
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
