import * as Phaser from 'phaser'
import { vocabulary } from '../../data/vocabulary'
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
import { whereWordEnglish, whereWordSpanish } from '../tutor/spanish'
import type { RushMicroInput } from '../rush/types'
import type { GameResult, VocabWord, WherePack } from '../../types'

export const WHERE_SCENE_KEY = 'WhereScene'
export const WHERE_MINIGAME_ID = 'where'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const CARD_X = 270
const CARD_Y = 400
const CARD_SIZE = 170
const CARD_HIT = 190
const BUCKET_Y = 770
const BUCKET_W = 150
const BUCKET_H = 100
const SOLO_LIVES = 3

interface Bucket {
  id: WherePack
  container: Phaser.GameObjects.Container
  bg: Phaser.GameObjects.Rectangle
  bounds: Phaser.Geom.Rectangle
}

const CATEGORIES: {
  id: WherePack
  label: string
  emoji: string
  x: number
  color: number
}[] = [
  { id: 'animals', label: 'animals', emoji: '🐾', x: 95, color: 0x22c55e },
  { id: 'home', label: 'home', emoji: '🏠', x: 270, color: 0xf59e0b },
  { id: 'nature', label: 'nature', emoji: '🌿', x: 445, color: 0x38bdf8 },
]

export class WhereScene extends Phaser.Scene {
  private rush: RushMicroInput | null = null
  private word: VocabWord | null = null
  private roundActive = false
  private rushStarted = false
  private rushResolved = false
  private buckets: Bucket[] = []
  private highlighted: Bucket | null = null
  private promptValue!: Phaser.GameObjects.Text
  private card!: Phaser.GameObjects.Container
  private cardEmoji!: Phaser.GameObjects.Text
  private soloPool: VocabWord[] = []
  private soloLives = SOLO_LIVES
  private soloScore = 0
  private soloWins = 0
  private soloLosses = 0
  private soloEnded = false
  private soloStartedAt = 0
  private lastSoloWordId = ''
  private soloErrors = new Set<string>()
  private soloToast: Phaser.GameObjects.Text | null = null
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private tutor!: TutorSession

  constructor() {
    super({ key: WHERE_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.word = null
    this.roundActive = false
    this.rushStarted = false
    this.rushResolved = false
    this.buckets = []
    this.highlighted = null
    this.soloPool = []
    this.soloLives = SOLO_LIVES
    this.soloScore = 0
    this.soloWins = 0
    this.soloLosses = 0
    this.soloEnded = false
    this.soloStartedAt = 0
    this.lastSoloWordId = ''
    this.soloErrors.clear()
    this.soloToast = null
    this.tutor = new TutorSession(this, WHERE_MINIGAME_ID)

    this.buildBackground()
    this.events.once('shutdown', () => {
      stopSpeaking()
    })

    const rushWord = this.rush ? this.rush.words[0] : null
    if (rushWord) {
      this.word = rushWord
    }

    this.buildPrompt()
    this.buildBuckets()
    this.buildCard()
    this.buildInput()

    if (this.rush) {
      const wherePacks = new Set(['animals', 'home', 'nature'])
      if (!rushWord || !wherePacks.has(rushWord.pack)) {
        this.finishRush(false)
        return
      }
      this.showWord()
      this.speakWord()
      return
    }

    this.soloPool = this.tutor.pool(
      vocabulary.filter(
        (entry) =>
          entry.pack === 'animals' ||
          entry.pack === 'home' ||
          entry.pack === 'nature',
      ),
    )
    this.buildSoloHud()
    this.buildSoloIntro()
    this.tutor.initSolo()
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#0b1220')
    this.add.rectangle(270, 300, WIDTH, 600, 0x111c31, 0.7).setDepth(-10)
    for (const category of CATEGORIES) {
      this.add
        .circle(category.x, BUCKET_Y, 90, category.color, 0.08)
        .setDepth(-5)
    }
  }

  private buildPrompt() {
    const panel = this.add.graphics().setDepth(50)
    panel.fillStyle(0x111c31, 0.96)
    panel.fillRoundedRect(70, 78, 400, 92, 20)
    panel.lineStyle(2, 0x2b3a5a, 1)
    panel.strokeRoundedRect(70, 78, 400, 92, 20)

    const useVoice = hasSpeechVoices()

    this.add
      .text(270, 96, useVoice ? 'Escucha la palabra' : 'Lee la palabra', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5, 0)
      .setDepth(51)

    this.promptValue = this.add
      .text(270, 132, this.word?.english ?? '', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setVisible(!useVoice)

    const buttonBg = this.add.rectangle(0, 0, 230, 50, 0x6366f1)
    const buttonLabel = this.add
      .text(0, 0, '🔊 Repetir', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const speakButton = this.add
      .container(270, 132, [buttonBg, buttonLabel])
      .setSize(230, 50)
      .setDepth(52)
      .setVisible(useVoice)

    speakButton.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 230, 50),
      Phaser.Geom.Rectangle.Contains,
    )
    speakButton.on('pointerup', () => this.repeatWord())
  }

  private buildBuckets() {
    for (const category of CATEGORIES) {
      const container = this.add.container(category.x, BUCKET_Y).setDepth(20)
      const bg = this.add
        .rectangle(0, 0, BUCKET_W, BUCKET_H, 0x16233b)
        .setStrokeStyle(3, category.color)
      const emoji = this.add
        .text(0, -22, category.emoji, {
          fontFamily: EMOJI_FONT,
          fontSize: '36px',
        })
        .setOrigin(0.5)
      const label = this.add
        .text(0, 26, category.label, {
          fontFamily: FONT,
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#e6edf7',
        })
        .setOrigin(0.5)

      container.add([bg, emoji, label])
      this.buckets.push({
        id: category.id,
        container,
        bg,
        bounds: new Phaser.Geom.Rectangle(
          category.x - BUCKET_W / 2,
          BUCKET_Y - BUCKET_H / 2,
          BUCKET_W,
          BUCKET_H,
        ),
      })
    }

    this.add
      .text(270, 640, 'Arrastra el emoji al grupo correcto', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
  }

  private buildCard() {
    this.card = this.add.container(CARD_X, CARD_Y).setDepth(100)
    const bg = this.add
      .rectangle(0, 0, CARD_SIZE, CARD_SIZE, 0x1d2d4a)
      .setStrokeStyle(3, 0x60a5fa)
    this.cardEmoji = this.add
      .text(0, -4, this.word?.emoji ?? '🧭', {
        fontFamily: EMOJI_FONT,
        fontSize: '92px',
      })
      .setOrigin(0.5)

    this.card.add([bg, this.cardEmoji])
    this.card.setSize(CARD_SIZE, CARD_SIZE)
    const hitOffset = (CARD_SIZE - CARD_HIT) / 2
    this.card.setInteractive(
      new Phaser.Geom.Rectangle(hitOffset, hitOffset, CARD_HIT, CARD_HIT),
      Phaser.Geom.Rectangle.Contains,
    )
    this.input.setDraggable(this.card)
    this.card.setData('homeX', CARD_X)
    this.card.setData('homeY', CARD_Y)
  }

  private buildInput() {
    this.input.on(
      'dragstart',
      (
        _pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.Container,
      ) => {
        if (!this.roundActive) {
          return
        }
        gameObject.setDepth(400)
        this.tweens.add({
          targets: gameObject,
          scale: 1.08,
          duration: 100,
          ease: 'Back.out',
        })
      },
    )

    this.input.on(
      'drag',
      (
        pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.Container,
        dragX: number,
        dragY: number,
      ) => {
        if (!this.roundActive) {
          return
        }
        gameObject.x = dragX
        gameObject.y = dragY
        this.highlightBucket(pointer)
      },
    )

    this.input.on(
      'dragend',
      (
        pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.Container,
      ) => {
        if (!this.roundActive) {
          return
        }
        gameObject.setDepth(100)
        this.tweens.add({ targets: gameObject, scale: 1, duration: 120 })

        const bucket = this.bucketAt(pointer.x, pointer.y)
        this.resetBuckets()

        if (!bucket) {
          this.tweens.add({
            targets: gameObject,
            x: CARD_X,
            y: CARD_Y,
            duration: 180,
            ease: 'Quad.out',
          })
          return
        }

        const correct = bucket.id === this.word?.pack
        if (this.rush) {
          this.finishRush(correct)
        } else {
          this.resolveSolo(correct)
        }
      },
    )
  }

  private highlightBucket(pointer: Phaser.Input.Pointer) {
    const bucket = this.bucketAt(pointer.x, pointer.y)
    if (bucket === this.highlighted) {
      return
    }
    this.resetBuckets()
    this.highlighted = bucket
    if (bucket) {
      bucket.bg.setFillStyle(0x334155, 1)
      this.tweens.add({
        targets: bucket.container,
        scale: 1.06,
        duration: 90,
      })
    }
  }

  private resetBuckets() {
    this.highlighted = null
    this.buckets.forEach((bucket) => {
      bucket.bg.setFillStyle(0x16233b, 1)
      bucket.container.setScale(1)
    })
  }

  private bucketAt(x: number, y: number): Bucket | null {
    return (
      this.buckets.find((bucket) =>
        Phaser.Geom.Rectangle.Contains(bucket.bounds, x, y),
      ) ?? null
    )
  }

  private showWord() {
    if (!this.word) {
      return
    }

    this.promptValue.setText(this.word.english)
    this.cardEmoji.setText(this.word.emoji)
    this.clearSoloToast()
    this.tweens.killTweensOf(this.card)
    this.card
      .setPosition(CARD_X, CARD_Y)
      .setScale(1)
      .setAlpha(1)
      .setDepth(100)
    this.card.setData('homeX', CARD_X)
    this.card.setData('homeY', CARD_Y)
    this.roundActive = !this.rush
    this.resetBuckets()

    if (!this.rush) {
      this.tweens.add({
        targets: this.card,
        scale: { from: 0.82, to: 1 },
        duration: 150,
        ease: 'Back.out',
      })
    }
  }

  private speakWord() {
    if (!this.word) {
      return
    }

    if (!this.rush) {
      if (hasSpeechVoices()) {
        speakEnglish(this.word.english)
      }
      return
    }

    const start = () => this.notifyStarted()

    if (!hasSpeechVoices()) {
      start()
      return
    }

    speakEnglish(this.word.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private repeatWord() {
    if (this.word && hasSpeechVoices()) {
      speakEnglish(this.word.english)
    }
  }

  private notifyStarted() {
    if (!this.rush || !this.word || this.rushStarted || this.rushResolved) {
      return
    }
    this.rushStarted = true
    this.roundActive = true
    gameEvents.emit(GameEvent.MicroStarted, {
      round: this.rush.round,
      wordIds: [this.word.id],
      phrase: {
        english: whereWordEnglish(this.word),
        spanish: whereWordSpanish(this.word),
      },
    })
  }

  private finishRush(won: boolean) {
    if (!this.rush || !this.word || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    if (!won) {
      const word = this.word
      showRushFailure(
        this,
        {
          english: whereWordEnglish(word),
          spanish: whereWordSpanish(word),
        },
        this.rush.round,
        [word.id],
      )
      return
    }
    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds: [this.word.id],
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
      .text(270, 250, '🧭 ¿Dónde va?', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const lines = [
      'Escucha la palabra y arrastra el emoji.',
      'Elige: animals, home o nature.',
      'Tienes 3 vidas.',
    ].map((line, index) =>
      this.add
        .text(270, 350 + index * 42, line, {
          fontFamily: FONT,
          fontSize: '21px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 420 },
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
          : 'Sin voz: verás la palabra escrita.',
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
    this.soloWins = 0
    this.soloLosses = 0
    this.soloEnded = false
    this.lastSoloWordId = ''
    this.soloErrors.clear()
    this.updateSoloHud()
    this.startSoloRound()
  }

  private startSoloRound() {
    if (this.soloEnded) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloRound())
  }

  private beginSoloRound() {
    if (this.soloEnded) {
      return
    }
    this.soloPool = this.tutor.pool(
      vocabulary.filter(
        (entry) =>
          entry.pack === 'animals' ||
          entry.pack === 'home' ||
          entry.pack === 'nature',
      ),
    )
    const word =
      pickWeightedWord(this.soloPool, this.lastSoloWordId) ??
      this.soloPool[0]
    if (!word) {
      this.endSolo()
      return
    }

    this.word = word
    this.lastSoloWordId = word.id
    markWordSeen(word.id)
    this.showWord()
    this.speakWord()
  }

  private resolveSolo(correct: boolean) {
    if (!this.roundActive || this.soloEnded || !this.word) {
      return
    }

    this.roundActive = false
    const word = this.word

    if (correct) {
      this.soloWins += 1
      this.soloScore += 100
      recordHit(word.id)
      this.tutor.notifyRoundCompleted()
      sfx.success()
      this.cameras.main.flash(120, 60, 200, 140)
      this.showSoloToast('¡Correcto! +100', '#15803d')
    } else {
      this.soloLosses += 1
      this.soloLives -= 1
      recordError(word.id)
      this.soloErrors.add(word.id)
      sfx.error()
      this.cameras.main.flash(160, 150, 20, 20)
      this.cameras.main.shake(180, 0.006)
      this.showSoloToast(`Era ${word.pack}`, '#b91c1c')
      showCorrection(
        this,
        whereWordEnglish(word),
        whereWordSpanish(word),
        CORRECTION_MS,
      )
    }

    this.updateSoloHud()

    const delay = correct ? 550 : CORRECTION_MS + 400
    if (this.soloLives <= 0) {
      this.time.delayedCall(delay, () => this.endSolo())
      return
    }

    this.time.delayedCall(delay, () => this.startSoloRound())
  }

  private showSoloToast(message: string, background: string) {
    this.clearSoloToast()

    const toast = this.add
      .text(270, 240, message, {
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
      y: 252,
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
        y: 264,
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
      minigameId: WHERE_MINIGAME_ID,
      score: this.soloScore,
      correct: this.soloWins,
      total: this.soloWins + this.soloLosses,
      durationMs: Math.round(this.time.now - this.soloStartedAt),
      message: this.buildSoloMessage(),
      review: getReviewWordsFor(this.soloErrors),
    }

    this.time.delayedCall(900, () => {
      gameEvents.emit(GameEvent.Complete, result)
    })
  }

  private buildSoloMessage(): string {
    const wins = this.soloWins
    if (wins >= 12) {
      return `¡Clasificador experto! ${wins} aciertos. 🧭`
    }
    if (wins >= 6) {
      return `Buen trabajo: ${wins} aciertos clasificando. 🔥`
    }
    if (wins >= 1) {
      return `Clasificaste ${wins} palabra(s). Sigue practicando. 😊`
    }
    return 'Los grupos te ganaron. ¡Otra vez! 💨'
  }
}
