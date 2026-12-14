import * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import {
  getReviewWordsFor,
  markWordSeen,
  recordError,
  recordHit,
} from '../progress'
import {
  hasSpeechVoices,
  speakEnglish,
  stopSpeaking,
  unlockSpeech,
} from '../speech'
import { vocabularyByPack } from '../../data/vocabulary'
import { sfx } from '../sfx'
import { TutorSession } from '../tutor/TutorSession'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import { showRushFailure } from '../tutor/rushFail'
import { luggageOrderSpanish } from '../tutor/spanish'
import {
  createClothingGraphics,
  drawColorBlob,
  drawSuitcase,
} from '../luggage/draw'
import {
  buildRushLuggageOrder,
  buildSoloLuggageOrder,
} from '../luggage/order'
import type { LuggageCard, LuggageOrder } from '../luggage/order'
import type { RushMicroInput } from '../rush/types'
import type { GameResult } from '../../types'

export const LUGGAGE_SCENE_KEY = 'LuggageScene'
export const LUGGAGE_MINIGAME_ID = 'luggage'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const ORDER_TEXT_Y = 135
const SPEAK_Y = 220
const SUITCASE = { x: 270, y: 500, w: 240, h: 180 }
const SUITCASE_DROP = new Phaser.Geom.Rectangle(
  SUITCASE.x - SUITCASE.w / 2,
  SUITCASE.y - SUITCASE.h / 2,
  SUITCASE.w,
  SUITCASE.h,
)
const TRAY_Y = 790
const CARD_W = 100
const CARD_H = 120
const CARD_GAP = 14
const SOLO_LIVES = 3
const SOLO_BASE_TIME = 14000
const SOLO_MIN_TIME = 8000
const SOLO_TIME_STEP = 600

interface TrayCard {
  clothingId: string
  colorId: string
  container: Phaser.GameObjects.Container
  badge: Phaser.GameObjects.Text
}

function parseColor(color: string | undefined): number {
  if (!color) {
    return 0x94a3b8
  }
  return Number.parseInt(color.slice(1), 16)
}

export class LuggageScene extends Phaser.Scene {
  private rush: RushMicroInput | null = null
  private order: LuggageOrder | null = null
  private cards: TrayCard[] = []
  private added = new Map<string, number>()
  private suitcaseItems: Phaser.GameObjects.GameObject[] = []
  private roundActive = false
  private orderStarted = false
  private rushResolved = false
  private orderText!: Phaser.GameObjects.Text
  private timerFill!: Phaser.GameObjects.Rectangle
  private timerText!: Phaser.GameObjects.Text
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private soloLives = SOLO_LIVES
  private soloScore = 0
  private soloServed = 0
  private soloMistakes = 0
  private soloEnded = false
  private soloStartedAt = 0
  private soloErrors = new Set<string>()
  private timerLimit = SOLO_BASE_TIME
  private deadline = 0
  private lastTickSecond = -1
  private soloToast: Phaser.GameObjects.Text | null = null
  private tutor!: TutorSession
  private feedbackActive = false
  private feedbackStartedAt = 0
  private tutorPausedAt = 0

  constructor() {
    super({ key: LUGGAGE_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.order = null
    this.cards = []
    this.added = new Map()
    this.suitcaseItems = []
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
    this.timerLimit = SOLO_BASE_TIME
    this.deadline = 0
    this.lastTickSecond = -1
    this.soloToast = null
    this.feedbackActive = false
    this.feedbackStartedAt = 0
    this.tutorPausedAt = 0
    this.tutor = new TutorSession(this, LUGGAGE_MINIGAME_ID)

    this.buildBackground()
    this.buildOrderUi()
    this.buildSuitcase()
    this.buildInput()

    this.events.once('shutdown', () => {
      stopSpeaking()
    })

    if (this.rush) {
      if (this.rush.words.length === 0) {
        this.add
          .text(270, 480, 'Sin ropa para empacar', {
            fontFamily: FONT,
            fontSize: '24px',
            color: '#cbd5e1',
          })
          .setOrigin(0.5)
        return
      }
      this.order = buildRushLuggageOrder(this.rush.words)
      this.showOrder()
      this.speakRushOrder()
      return
    }

    this.buildSoloHud()
    this.buildSoloIntro()
    this.tutor.initSolo()
  }

  onTutorPause() {
    if (this.rush || this.soloEnded || !this.roundActive || this.feedbackActive) {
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
    this.deadline += this.game.loop.time - this.tutorPausedAt
    this.tutorPausedAt = 0
  }

  update(time: number) {
    if (this.rush || this.soloEnded || !this.roundActive || this.feedbackActive) {
      return
    }

    const remaining = Math.max(0, this.deadline - time)
    const ratio =
      this.timerLimit > 0 ? Phaser.Math.Clamp(remaining / this.timerLimit, 0, 1) : 0
    this.timerFill.scaleX = ratio
    this.timerFill.setFillStyle(
      ratio > 0.5 ? 0x34d399 : ratio > 0.25 ? 0xfbbf24 : 0xef4444,
    )

    const seconds = Math.ceil(remaining / 1000)
    if (seconds !== this.lastTickSecond) {
      this.lastTickSecond = seconds
      this.timerText.setText(`${seconds}s`)
      if (seconds <= 3 && seconds > 0) {
        sfx.tick()
        this.tweens.add({
          targets: this.timerText,
          scale: 1.35,
          duration: 90,
          yoyo: true,
        })
      }
    }

    if (remaining <= 0) {
      this.handleSoloTimeout()
    }
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#0b1220')
    this.add.rectangle(270, 480, WIDTH, HEIGHT, 0x111c31, 0.55).setDepth(-10)
    this.add.rectangle(270, 610, WIDTH, 4, 0x334155, 0.8).setDepth(-9)
    for (let index = 0; index < 6; index += 1) {
      this.add
        .rectangle(70 + index * 80, 610, 40, 8, 0xe2e8f0, 0.5)
        .setDepth(-9)
    }
    this.add
      .text(480, 70, '✈️', { fontFamily: EMOJI_FONT, fontSize: '34px' })
      .setOrigin(0.5)
      .setDepth(-5)
  }

  private buildOrderUi() {
    const bubble = this.add.graphics().setDepth(40)
    bubble.fillStyle(0xf8fafc, 1)
    bubble.fillRoundedRect(50, 80, WIDTH - 100, 110, 22)

    this.orderText = this.add
      .text(270, ORDER_TEXT_Y, '', {
        fontFamily: FONT,
        fontSize: '27px',
        fontStyle: 'bold',
        color: '#0b1220',
        align: 'center',
        wordWrap: { width: WIDTH - 130, useAdvancedWrap: true },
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
    const speakButton = this.add
      .container(270, SPEAK_Y, [buttonBg, buttonLabel])
      .setSize(210, 46)
      .setDepth(42)
    speakButton.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 210, 46),
      Phaser.Geom.Rectangle.Contains,
    )
    speakButton.on('pointerup', () => this.repeatOrder())
  }

  private buildSuitcase() {
    drawSuitcase(this, SUITCASE.x, SUITCASE.y, SUITCASE.w, SUITCASE.h).setDepth(
      20,
    )
    this.add
      .text(270, 640, 'Arrastra la ropa a la maleta', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(20)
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
        _pointer: Phaser.Input.Pointer,
        gameObject: Phaser.GameObjects.Container,
        dragX: number,
        dragY: number,
      ) => {
        if (!this.roundActive) {
          return
        }
        gameObject.x = dragX
        gameObject.y = dragY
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

        const homeX = gameObject.getData('homeX') as number
        const homeY = gameObject.getData('homeY') as number
        this.tweens.add({
          targets: gameObject,
          x: homeX,
          y: homeY,
          duration: 170,
          ease: 'Quad.out',
        })

        const tray = gameObject.getData('tray') as TrayCard | undefined
        if (!tray) {
          return
        }
        if (Phaser.Geom.Rectangle.Contains(SUITCASE_DROP, pointer.x, pointer.y)) {
          this.handleDrop(tray)
        }
      },
    )
  }


  private showOrder() {
    if (!this.order) {
      return
    }

    this.orderText.setText(this.order.english)
    this.added.clear()
    this.clearTray()
    this.clearSuitcase()
    this.buildTray()
    this.roundActive = false
    this.orderStarted = false
    this.lastTickSecond = -1

    const seen = new Set<string>()
    this.order.cards.forEach((card) => {
      seen.add(card.clothing.id)
      seen.add(card.color.id)
    })
    seen.forEach((id) => markWordSeen(id))

    if (!this.rush) {
      this.timerLimit = Math.max(
        SOLO_MIN_TIME,
        SOLO_BASE_TIME - this.soloServed * SOLO_TIME_STEP,
      )
      this.timerFill.scaleX = 1
      this.timerFill.setFillStyle(0x34d399)
      this.timerText.setText(`${Math.round(this.timerLimit / 1000)}s`)
    }
  }

  private buildTray() {
    if (!this.order) {
      return
    }
    const count = this.order.cards.length
    const totalWidth = count * CARD_W + (count - 1) * CARD_GAP
    const startLeft = (WIDTH - totalWidth) / 2
    this.order.cards.forEach((card, index) => {
      const x = startLeft + CARD_W / 2 + index * (CARD_W + CARD_GAP)
      this.createTrayCard(card, x, TRAY_Y)
    })
  }

  private createTrayCard(card: LuggageCard, x: number, y: number) {
    const container = this.add.container(x, y).setDepth(100)
    const bg = this.add
      .rectangle(0, 0, CARD_W, CARD_H, 0x16233b)
      .setStrokeStyle(2, 0x3b4d6b)
    const clothing = createClothingGraphics(
      this,
      card.clothing.id,
      parseColor(card.color.color),
      0.78,
    )
    clothing.setPosition(0, -4)
    const blob = drawColorBlob(this, card.color.color ?? '#94a3b8', 9)
    blob.setPosition(32, -44)
    const badge = this.add
      .text(32, 42, '', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#6366f1',
        padding: { left: 5, right: 5, top: 1, bottom: 1 },
      })
      .setOrigin(1, 0)
      .setVisible(false)

    container.add([bg, clothing, blob, badge])
    container.setSize(CARD_W, CARD_H)
    const hitOffset = (CARD_W - 110) / 2
    const hitOffsetY = (CARD_H - 130) / 2
    container.setInteractive(
      new Phaser.Geom.Rectangle(hitOffset, hitOffsetY, 110, 130),
      Phaser.Geom.Rectangle.Contains,
    )
    this.input.setDraggable(container)
    container.setData('homeX', x)
    container.setData('homeY', y)

    const tray: TrayCard = {
      clothingId: card.clothing.id,
      colorId: card.color.id,
      container,
      badge,
    }
    container.setData('tray', tray)
    this.cards.push(tray)
  }

  private clearTray() {
    this.cards.forEach((card) => card.container.destroy(true))
    this.cards = []
  }

  private clearSuitcase() {
    this.suitcaseItems.forEach((item) => item.destroy())
    this.suitcaseItems = []
  }

  private addToSuitcase(item: LuggageCard) {
    const index = this.suitcaseItems.length
    const columns = [-68, 0, 68]
    const rows = [-34, 34]
    const x = SUITCASE.x + columns[index % 3]
    const y = SUITCASE.y + rows[Math.min(1, Math.floor(index / 3))]
    const graphic = createClothingGraphics(
      this,
      item.clothing.id,
      parseColor(item.color.color),
      0.5,
    )
    graphic.setPosition(x, y).setDepth(21)
    this.suitcaseItems.push(graphic)
  }

  private updateBadge(tray: TrayCard, count: number) {
    const item = this.order?.items.find(
      (entry) =>
        entry.clothing.id === tray.clothingId && entry.color.id === tray.colorId,
    )
    if (!item) {
      return
    }
    tray.badge.setVisible(true).setText(String(count))
    tray.badge.setBackgroundColor(count >= item.quantity ? '#22c55e' : '#6366f1')
  }

  private handleDrop(tray: TrayCard) {
    if (!this.roundActive || !this.order || this.feedbackActive) {
      return
    }

    const item = this.order.items.find(
      (entry) =>
        entry.clothing.id === tray.clothingId && entry.color.id === tray.colorId,
    )
    const key = `${tray.clothingId}|${tray.colorId}`
    const have = this.added.get(key) ?? 0

    if (!item || have >= item.quantity) {
      this.handleMistake()
      return
    }

    this.added.set(key, have + 1)
    sfx.pop()
    this.addToSuitcase(item)
    this.updateBadge(tray, have + 1)

    if (this.isOrderComplete()) {
      this.succeedOrder()
    }
  }

  private isOrderComplete(): boolean {
    if (!this.order) {
      return false
    }
    return this.order.items.every((item) => {
      const key = `${item.clothing.id}|${item.color.id}`
      return (this.added.get(key) ?? 0) >= item.quantity
    })
  }

  private succeedOrder() {
    if (!this.order) {
      return
    }

    if (this.rush) {
      sfx.success()
      this.finishRush(true)
      return
    }

    this.roundActive = false
    this.soloServed += 1
    const remaining = Math.max(0, this.deadline - this.game.loop.time)
    const gained = 100 + Math.round(remaining / 1000) * 5
    this.soloScore += gained
    this.order.targetWordIds.forEach((id) => recordHit(id))
    this.tutor.notifyRoundCompleted()
    sfx.success()
    this.cameras.main.flash(140, 60, 200, 140)
    this.showSoloToast(`¡Maleta lista! +${gained}`, '#15803d')
    this.updateSoloHud()
    this.time.delayedCall(700, () => this.startNextSoloOrder())
  }

  private handleMistake() {
    if (this.rush) {
      sfx.error()
      this.finishRush(false)
      return
    }
    if (this.soloEnded || !this.order) {
      return
    }

    this.soloLives -= 1
    this.soloMistakes += 1
    this.order.targetWordIds.forEach((id) => {
      recordError(id)
      this.soloErrors.add(id)
    })
    sfx.error()
    this.cameras.main.flash(160, 150, 20, 20)
    this.cameras.main.shake(180, 0.006)
    this.showSoloToast('¡Esa prenda no va! 💥', '#b91c1c')
    this.updateSoloHud()
    this.feedbackActive = true
    this.feedbackStartedAt = this.game.loop.time
    showCorrection(
      this,
      this.order.english,
      luggageOrderSpanish(this.order),
      CORRECTION_MS,
      () => {
        this.feedbackActive = false
        if (this.roundActive) {
          this.deadline += this.game.loop.time - this.feedbackStartedAt
        }
      },
    )

    if (this.soloLives <= 0) {
      this.roundActive = false
      this.time.delayedCall(CORRECTION_MS + 400, () => this.endSolo())
    }
  }

  private handleSoloTimeout() {
    if (!this.roundActive || this.soloEnded || !this.order) {
      return
    }
    this.roundActive = false
    this.soloLives -= 1
    this.soloMistakes += 1
    this.order.targetWordIds.forEach((id) => {
      recordError(id)
      this.soloErrors.add(id)
    })
    sfx.error()
    this.cameras.main.flash(180, 150, 20, 20)
    this.cameras.main.shake(220, 0.007)
    this.showSoloToast('¡Se fue el vuelo! ✈️', '#b91c1c')
    this.updateSoloHud()
    showCorrection(
      this,
      this.order.english,
      luggageOrderSpanish(this.order),
      CORRECTION_MS,
    )

    if (this.soloLives <= 0) {
      this.time.delayedCall(CORRECTION_MS + 400, () => this.endSolo())
      return
    }
    this.time.delayedCall(CORRECTION_MS + 400, () =>
      this.startNextSoloOrder(),
    )
  }

  private speakSoloOrder() {
    if (!this.order) {
      return
    }
    const start = () => {
      if (this.orderStarted || this.soloEnded || !this.order) {
        return
      }
      this.orderStarted = true
      this.roundActive = true
      this.deadline = this.game.loop.time + this.timerLimit
      this.lastTickSecond = -1
    }

    if (!hasSpeechVoices()) {
      start()
      return
    }
    speakEnglish(this.order.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private speakRushOrder() {
    if (!this.order || !this.rush) {
      return
    }
    const start = () => this.notifyRushStarted()

    if (!hasSpeechVoices()) {
      start()
      return
    }
    speakEnglish(this.order.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private repeatOrder() {
    if (this.order && hasSpeechVoices()) {
      sfx.click()
      speakEnglish(this.order.english)
    }
  }

  private notifyRushStarted() {
    if (!this.rush || !this.order || this.orderStarted) {
      return
    }
    this.orderStarted = true
    this.roundActive = true
    gameEvents.emit(GameEvent.MicroStarted, {
      round: this.rush.round,
      wordIds: this.order.targetWordIds,
      phrase: {
        english: this.order.english,
        spanish: luggageOrderSpanish(this.order),
      },
    })
  }

  private finishRush(won: boolean) {
    if (!this.rush || !this.order || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    if (!won) {
      showRushFailure(
        this,
        {
          english: this.order.english,
          spanish: luggageOrderSpanish(this.order),
        },
        this.rush.round,
        this.order.targetWordIds,
      )
      return
    }
    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds: this.order.targetWordIds,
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

    this.add
      .rectangle(30, 48, WIDTH - 60, 16, 0x0b1220)
      .setOrigin(0, 0.5)
      .setDepth(100)
    this.timerFill = this.add
      .rectangle(30, 48, WIDTH - 60, 16, 0x34d399)
      .setOrigin(0, 0.5)
      .setDepth(101)
    this.timerText = this.add
      .text(270, 48, '', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#0b1220',
      })
      .setOrigin(0.5)
      .setDepth(102)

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
      .text(270, 240, '🧳 Haz la maleta', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const lines = [
      'Escucha el pedido en inglés.',
      'Arrastra la ropa correcta a la maleta.',
      'Tienes 3 vidas y el vuelo no espera.',
    ].map((line, index) =>
      this.add
        .text(270, 340 + index * 42, line, {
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
    this.updateSoloHud()
    this.startNextSoloOrder()
  }

  private startNextSoloOrder() {
    if (this.soloEnded) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloOrder())
  }

  private beginSoloOrder() {
    if (this.soloEnded) {
      return
    }
    this.order = buildSoloLuggageOrder(
      this.tutor.pool(vocabularyByPack.clothing),
      this.tutor.pool(vocabularyByPack.colors),
    )
    this.showOrder()
    this.speakSoloOrder()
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
      minigameId: LUGGAGE_MINIGAME_ID,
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
    const served = this.soloServed
    if (served >= 10) {
      return `¡Empacador experto! ${served} maletas listas. 🧳`
    }
    if (served >= 5) {
      return `Buen viaje: ${served} pedidos empacados. ✈️`
    }
    if (served >= 1) {
      return `Empacaste ${served} pedido(s). El avión casi se va. 😅`
    }
    return 'El avión se fue sin la maleta. ¡Otra vez! 💨'
  }

  private showSoloToast(message: string, background: string) {
    this.clearSoloToast()
    const toast = this.add
      .text(270, 275, message, {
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
      y: 287,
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
        y: 300,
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
