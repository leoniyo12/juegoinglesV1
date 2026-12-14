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
import { sfx } from '../sfx'
import { TutorSession } from '../tutor/TutorSession'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import { showRushFailure } from '../tutor/rushFail'
import { roomOrderSpanish } from '../tutor/spanish'
import { buildRushRoomOrder, buildSoloRoomOrder, roomObjects } from '../room/order'
import type { RoomOrder } from '../room/order'
import type { RushMicroInput } from '../rush/types'
import type { GameResult } from '../../types'

export const ROOM_SCENE_KEY = 'RoomScene'
export const ROOM_MINIGAME_ID = 'room'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const OBJECT_HOME = { x: 250, y: 305 }
const OBJECT_SIZE = 84
const SOLO_LIVES = 3

interface Zone {
  id: string
  bounds: Phaser.Geom.Rectangle
}

const ZONES: Zone[] = [
  { id: 'on', bounds: new Phaser.Geom.Rectangle(130, 478, 240, 44) },
  { id: 'in', bounds: new Phaser.Geom.Rectangle(175, 540, 150, 38) },
  { id: 'under', bounds: new Phaser.Geom.Rectangle(120, 690, 260, 44) },
  { id: 'next to', bounds: new Phaser.Geom.Rectangle(425, 525, 90, 120) },
]

export class RoomScene extends Phaser.Scene {
  private rush: RushMicroInput | null = null
  private order: RoomOrder | null = null
  private objectCard!: Phaser.GameObjects.Container
  private objectEmoji!: Phaser.GameObjects.Text
  private orderText!: Phaser.GameObjects.Text
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private soloLives = SOLO_LIVES
  private soloScore = 0
  private soloServed = 0
  private soloMistakes = 0
  private soloEnded = false
  private soloStartedAt = 0
  private soloErrors = new Set<string>()
  private roundActive = false
  private orderStarted = false
  private rushResolved = false
  private lastObjectId = ''
  private soloToast: Phaser.GameObjects.Text | null = null
  private tutor!: TutorSession
  private feedbackActive = false

  constructor() {
    super({ key: ROOM_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.order = null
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
    this.lastObjectId = ''
    this.soloToast = null
    this.feedbackActive = false
    this.tutor = new TutorSession(this, ROOM_MINIGAME_ID)

    this.buildBackground()
    this.buildBed()
    this.buildOrderUi()
    this.buildObjectCard()
    this.buildInput()

    this.events.once('shutdown', () => {
      stopSpeaking()
    })

    if (this.rush) {
      if (this.rush.words.length === 0) {
        return
      }
      this.order = buildRushRoomOrder(this.rush.words)
      this.showOrder()
      this.speakOrder()
      return
    }

    this.buildSoloHud()
    this.buildSoloIntro()
    this.tutor.initSolo()
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#0b1220')
    this.add.rectangle(270, 260, WIDTH, 520, 0x1b2333, 1).setDepth(-12)
    this.add.rectangle(270, 760, WIDTH, 400, 0x3a2a20, 1).setDepth(-12)
    this.add.rectangle(270, 520, WIDTH, 6, 0x0b1220, 1).setDepth(-11)
    this.add.rectangle(250, 705, 360, 80, 0x5b3f2e, 0.8).setDepth(-10)
    this.add
      .text(480, 170, '🪟', { fontFamily: EMOJI_FONT, fontSize: '64px' })
      .setOrigin(0.5)
      .setDepth(-10)
  }

  private buildBed() {
    const g = this.add.graphics().setDepth(10)
    const wood = 0x6b4a34
    const woodDark = 0x4a3224
    const sheet = 0xe2e8f0
    const blanket = 0x3b82f6
    g.fillStyle(woodDark, 1)
    g.fillRoundedRect(100, 410, 300, 82, 16)
    g.fillStyle(wood, 1)
    g.fillRoundedRect(100, 480, 300, 110, 10)
    g.fillStyle(sheet, 1)
    g.fillRoundedRect(112, 492, 276, 86, 8)
    g.fillStyle(blanket, 1)
    g.fillRoundedRect(112, 520, 276, 70, 8)
    g.fillStyle(0x1d4ed8, 1)
    g.fillRoundedRect(175, 540, 150, 36, 10)
    g.fillStyle(0xf8fafc, 1)
    g.fillRoundedRect(130, 495, 92, 34, 10)
    g.fillRoundedRect(278, 495, 92, 34, 10)
    g.fillStyle(woodDark, 1)
    g.fillRect(138, 590, 16, 92)
    g.fillRect(346, 590, 16, 92)
    this.add
      .text(250, 410, '🛏️', { fontFamily: EMOJI_FONT, fontSize: '26px' })
      .setOrigin(0.5, 1)
      .setDepth(11)
    this.add
      .text(250, 792, 'Arrastra el objeto a su lugar', {
        fontFamily: FONT,
        fontSize: '19px',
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
        fontSize: '26px',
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
      if (this.order && hasSpeechVoices()) {
        sfx.click()
        speakEnglish(this.order.english)
      }
    })
  }

  private buildObjectCard() {
    this.objectCard = this.add.container(OBJECT_HOME.x, OBJECT_HOME.y).setDepth(100)
    const bg = this.add
      .rectangle(0, 0, OBJECT_SIZE, OBJECT_SIZE, 0x1d2d4a)
      .setStrokeStyle(3, 0x60a5fa)
    this.objectEmoji = this.add
      .text(0, 0, '📖', { fontFamily: EMOJI_FONT, fontSize: '46px' })
      .setOrigin(0.5)
    this.objectCard.add([bg, this.objectEmoji])
    this.objectCard.setSize(OBJECT_SIZE, OBJECT_SIZE)
    const hitOffset = (OBJECT_SIZE - 96) / 2
    this.objectCard.setInteractive(
      new Phaser.Geom.Rectangle(hitOffset, hitOffset, 96, 96),
      Phaser.Geom.Rectangle.Contains,
    )
    this.input.setDraggable(this.objectCard)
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
        this.tweens.add({ targets: gameObject, scale: 1.08, duration: 100 })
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
        this.tweens.add({
          targets: gameObject,
          x: OBJECT_HOME.x,
          y: OBJECT_HOME.y,
          duration: 180,
          ease: 'Quad.out',
        })

        const zone = ZONES.find((entry) =>
          Phaser.Geom.Rectangle.Contains(entry.bounds, pointer.x, pointer.y),
        )
        if (!zone) {
          return
        }
        this.handleDrop(zone.id)
      },
    )
  }

  private showOrder() {
    if (!this.order) {
      return
    }
    this.orderText.setText(this.order.english)
    this.objectEmoji.setText(this.order.object.emoji)
    this.tweens.killTweensOf(this.objectCard)
    this.objectCard
      .setPosition(OBJECT_HOME.x, OBJECT_HOME.y)
      .setScale(1)
      .setAlpha(1)
      .setDepth(100)
    this.roundActive = false
    this.orderStarted = false
    markWordSeen(this.order.object.id)
    markWordSeen(this.order.targetWordIds[1])
    this.clearSoloToast()
  }

  private speakOrder() {
    const order = this.order
    if (!order) {
      return
    }
    const start = () => {
      if (this.orderStarted || this.soloEnded) {
        return
      }
      this.orderStarted = true
      this.roundActive = true
      if (this.rush) {
        gameEvents.emit(GameEvent.MicroStarted, {
          round: this.rush.round,
          wordIds: order.targetWordIds,
          phrase: {
            english: order.english,
            spanish: roomOrderSpanish(order),
          },
        })
      }
    }

    if (!hasSpeechVoices()) {
      start()
      return
    }
    speakEnglish(order.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private handleDrop(zoneId: string) {
    if (!this.order || !this.roundActive || this.feedbackActive) {
      return
    }
    const correct = zoneId === this.order.preposition.id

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
    if (!this.order) {
      return
    }
    this.roundActive = false
    this.soloServed += 1
    this.soloScore += 100
    this.order.targetWordIds.forEach((id) => recordHit(id))
    this.tutor.notifyRoundCompleted()
    sfx.success()
    this.cameras.main.flash(130, 60, 200, 140)
    this.showSoloToast('¡Bien ordenado! +100', '#15803d')
    this.updateSoloHud()
    this.time.delayedCall(700, () => this.startNextSoloOrder())
  }

  private mistakeSolo() {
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
    this.showSoloToast('¡Ahí no va! 💥', '#b91c1c')
    this.updateSoloHud()
    this.feedbackActive = true
    showCorrection(
      this,
      this.order.english,
      roomOrderSpanish(this.order),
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
    if (!this.rush || !this.order || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    if (!won) {
      showRushFailure(
        this,
        { english: this.order.english, spanish: roomOrderSpanish(this.order) },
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
      .text(270, 150, '🧹 Ordena el cuarto', {
        fontFamily: FONT,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const intro = this.add
      .text(270, 205, 'Aprende las preposiciones:', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5)

    overlay.add([bg, title, intro])

    const panels = [
      { label: 'in', spanish: 'dentro', x: 150, y: 330, dot: { x: 0, y: 0 } },
      { label: 'on', spanish: 'sobre', x: 390, y: 330, dot: { x: 0, y: -46 } },
      { label: 'under', spanish: 'debajo', x: 150, y: 500, dot: { x: 0, y: 46 } },
      { label: 'next to', spanish: 'al lado', x: 390, y: 500, dot: { x: 48, y: 0 } },
    ]

    panels.forEach((panel) => {
      const box = this.add.rectangle(panel.x, panel.y, 64, 64, 0x16233b)
      box.setStrokeStyle(3, 0x60a5fa)
      const dot = this.add.circle(
        panel.x + panel.dot.x,
        panel.y + panel.dot.y,
        9,
        0xfbbf24,
      )
      const label = this.add
        .text(panel.x, panel.y + 56, panel.label, {
          fontFamily: FONT,
          fontSize: '21px',
          fontStyle: 'bold',
          color: '#e6edf7',
        })
        .setOrigin(0.5)
      const spanish = this.add
        .text(panel.x, panel.y + 81, panel.spanish, {
          fontFamily: FONT,
          fontSize: '15px',
          color: '#94a3b8',
        })
        .setOrigin(0.5)
      overlay.add([box, dot, label, spanish])
    })

    const info = this.add
      .text(270, 640, 'Tienes 3 vidas. Arrastra el objeto.', {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5)

    const buttonBg = this.add.rectangle(270, 720, 360, 78, 0x6366f1)
    const buttonText = this.add
      .text(270, 720, '🎤 Toca para empezar', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const note = this.add
      .text(
        270,
        790,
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

    overlay.add([info, buttonBg, buttonText, note])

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
    this.lastObjectId = ''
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
    const pool = this.tutor.pool(roomObjects)
    this.order = buildSoloRoomOrder(this.lastObjectId, pool)
    this.lastObjectId = this.order.object.id
    this.showOrder()
    this.speakOrder()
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
      minigameId: ROOM_MINIGAME_ID,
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
      return `¡Cuarto impecable! ${this.soloServed} pedidos. ✨`
    }
    if (this.soloServed >= 5) {
      return `Buen orden: ${this.soloServed} pedidos colocados. 🧹`
    }
    if (this.soloServed >= 1) {
      return `Ordenaste ${this.soloServed} pedido(s). Sigue practicando. 😊`
    }
    return 'El cuarto quedó hecho un desastre. ¡Otra vez! 💥'
  }

  private showSoloToast(message: string, background: string) {
    this.clearSoloToast()
    const toast = this.add
      .text(270, 245, message, {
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
      y: 257,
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
        y: 270,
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
