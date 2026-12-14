import * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import {
  hasSpeechVoices,
  isSpeechSupported,
  speakEnglish,
  stopSpeaking,
  unlockSpeech,
} from '../speech'
import { sfx } from '../sfx'
import { TutorSession } from '../tutor/TutorSession'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import { showRushFailure } from '../tutor/rushFail'
import { kitchenOrderSpanish } from '../tutor/spanish'
import { buildOrder, buildRushOrder, kitchenIngredients } from '../kitchen/order'
import {
  getReviewWordsFor,
  hasSeenWord,
  markWordSeen,
  recordError,
  recordHit,
} from '../progress'
import type { KitchenOrder } from '../kitchen/order'
import type { RushMicroInput } from '../rush/types'
import type { GameResult, VocabWord } from '../../types'

export const KITCHEN_SCENE_KEY = 'KitchenScene'
export const KITCHEN_MINIGAME_ID = 'kitchen'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const PLATE = { x: 270, y: 610 }
const PLATE_HIT = new Phaser.Geom.Circle(PLATE.x, PLATE.y, 160)
const MAX_LIVES = 3
const BASE_TIME = 18000
const TIME_DECREASE = 1400
const MIN_TIME = 7000
const TRAY_Y = 856
const TRAY_ICON = 96
const TRAY_GAP = 8
const TRAY_HIT = 120

const CUSTOMERS = ['🧑', '👩', '👨', '🧓', '👧', '🧑‍🎤', '👩‍🦰', '👨‍🦱']

const WRONG_REACTIONS = [
  (item: string) => `¿${item}? ¡El cliente pidió otra cosa! 😤`,
  (item: string) => `${item}… ¿en serio? El chef se pone a llorar. 😭`,
  (item: string) => `El cliente vio ${item} y llamó a su abogado. 📞`,
  (item: string) => `Mmm, ${item}. Mi abuela cocina mejor… y vive en otro país. 😅`,
  (item: string) => `¡${item}! La cocina está en llamas. Bueno, casi. 🔥`,
]

const TIMEOUT_REACTIONS = [
  '¡Se acabó el tiempo! El cliente se comió el mantel. 🍽️',
  'El cliente ya se fue a otro restaurante. 🏃',
  'Tardaste tanto que la comida caducó. 🕰️',
  'El cliente cuenta los minutos… y los granos de arroz. ⏳',
]

type KitchenInputMode = 'drag' | 'tap'
const INPUT_MODE_KEY = 'juegoingles:kitchen-input-mode'

function loadInputMode(): KitchenInputMode {
  if (typeof localStorage === 'undefined') {
    return 'tap'
  }
  try {
    return localStorage.getItem(INPUT_MODE_KEY) === 'drag' ? 'drag' : 'tap'
  } catch {
    return 'tap'
  }
}

let currentInputMode: KitchenInputMode = loadInputMode()

function saveInputMode(mode: KitchenInputMode): void {
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    localStorage.setItem(INPUT_MODE_KEY, mode)
  } catch {
    return
  }
}

interface TrayItem {
  id: string
  container: Phaser.GameObjects.Container
  badge: Phaser.GameObjects.Text
}

export class KitchenScene extends Phaser.Scene {
  private startedAt = 0
  private lives = MAX_LIVES
  private score = 0
  private served = 0
  private mistakes = 0
  private sessionErrors = new Set<string>()
  private roundsPlayed = 0
  private ended = false
  private speechReady = false
  private warnedNoVoice = false
  private roundActive = false
  private roundDeadline = 0
  private roundTimeLimit = BASE_TIME
  private lastShownSecond = -1
  private order: KitchenOrder | null = null
  private required = new Map<string, number>()
  private added = new Map<string, number>()
  private trayItems: TrayItem[] = []
  private plateItems: Phaser.GameObjects.Text[] = []
  private hintContainer: Phaser.GameObjects.Container | null = null
  private reactionToast: Phaser.GameObjects.Text | null = null
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private timerFill!: Phaser.GameObjects.Rectangle
  private timerText!: Phaser.GameObjects.Text
  private customerText!: Phaser.GameObjects.Text
  private orderText!: Phaser.GameObjects.Text
  private rush: RushMicroInput | null = null
  private rushStarted = false
  private rushResolved = false
  private modeButtonBg!: Phaser.GameObjects.Rectangle
  private modeButtonText!: Phaser.GameObjects.Text
  private tutor!: TutorSession
  private feedbackActive = false
  private feedbackStartedAt = 0
  private tutorPausedAt = 0

  constructor() {
    super({ key: KITCHEN_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.startedAt = 0
    this.lives = MAX_LIVES
    this.score = 0
    this.served = 0
    this.mistakes = 0
    this.sessionErrors.clear()
    this.roundsPlayed = 0
    this.ended = false
    this.speechReady = false
    this.warnedNoVoice = false
    this.roundActive = false
    this.roundDeadline = 0
    this.roundTimeLimit = BASE_TIME
    this.lastShownSecond = -1
    this.order = null
    this.required.clear()
    this.added.clear()
    this.trayItems = []
    this.plateItems = []
    this.hintContainer = null
    this.reactionToast = null
    this.rushStarted = false
    this.rushResolved = false
    this.feedbackActive = false
    this.feedbackStartedAt = 0
    this.tutorPausedAt = 0
    this.tutor = new TutorSession(this, KITCHEN_MINIGAME_ID)

    this.buildBackground()
    this.buildCustomer()
    this.buildPlate()
    this.buildInput()
    this.buildInputModeToggle()

    this.events.once('shutdown', () => {
      stopSpeaking()
      this.hideHint()
    })

    if (this.rush) {
      this.startRushRound()
      return
    }

    this.buildHud()
    this.buildIntro()
    this.tutor.initSolo()
  }

  onTutorPause() {
    if (this.rush || this.ended || !this.roundActive || this.feedbackActive) {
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

  update(time: number) {
    if (this.rush) {
      return
    }
    if (this.ended || !this.roundActive || this.feedbackActive) {
      return
    }

    const remaining = Math.max(0, this.roundDeadline - time)
    const ratio = Phaser.Math.Clamp(remaining / this.roundTimeLimit, 0, 1)
    this.timerFill.scaleX = ratio
    this.timerFill.setFillStyle(
      ratio > 0.5 ? 0x34d399 : ratio > 0.25 ? 0xfbbf24 : 0xef4444,
    )
    this.timerFill.alpha =
      ratio > 0.25 ? 1 : 0.55 + Math.abs(Math.sin(time / 90)) * 0.45

    const seconds = Math.ceil(remaining / 1000)
    if (seconds !== this.lastShownSecond) {
      this.lastShownSecond = seconds
      this.timerText.setText(`${seconds}s`)
      if (seconds <= 3 && seconds > 0) {
        sfx.tick()
        this.tweens.add({
          targets: this.timerText,
          scale: 1.4,
          duration: 90,
          yoyo: true,
        })
      }
    }

    if (remaining <= 0) {
      this.registerMistake('timeout')
    }
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#15111d')
    this.add.rectangle(270, 215, WIDTH, 430, 0x1b1526).setDepth(-10)
    this.add.rectangle(270, 695, WIDTH, 530, 0x2a1f30).setDepth(-10)
    this.add.rectangle(270, 432, WIDTH, 6, 0x3b2c40).setDepth(-9)
  }

  private buildHud() {
    this.heartsText = this.add
      .text(30, 20, '', { fontFamily: EMOJI_FONT, fontSize: '28px' })
      .setDepth(50)

    this.scoreText = this.add
      .text(WIDTH - 30, 22, '0 pts', {
        fontFamily: FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(1, 0)
      .setDepth(50)

    this.add
      .rectangle(30, 70, WIDTH - 60, 18, 0x0b1220)
      .setOrigin(0, 0.5)
      .setDepth(50)

    this.timerFill = this.add
      .rectangle(30, 70, WIDTH - 60, 18, 0x34d399)
      .setOrigin(0, 0.5)
      .setDepth(51)

    this.timerText = this.add
      .text(270, 70, '', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#0b1220',
      })
      .setOrigin(0.5)
      .setDepth(52)

    this.updateHud()
  }

  private buildCustomer() {
    this.customerText = this.add
      .text(270, 150, '🧑', { fontFamily: EMOJI_FONT, fontSize: '82px' })
      .setOrigin(0.5)
      .setDepth(40)

    this.tweens.add({
      targets: this.customerText,
      y: 158,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })

    const bubble = this.add.graphics().setDepth(40)
    bubble.fillStyle(0xf8fafc, 1)
    bubble.fillRoundedRect(50, 222, WIDTH - 100, 130, 24)

    this.orderText = this.add
      .text(270, 287, '', {
        fontFamily: FONT,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#0b1220',
        align: 'center',
        wordWrap: { width: WIDTH - 140, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(41)

    const buttonBg = this.add.rectangle(0, 0, 240, 56, 0x6366f1)
    const buttonLabel = this.add
      .text(0, 0, '🔊 Escuchar', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const speakButton = this.add
      .container(270, 382, [buttonBg, buttonLabel])
      .setSize(240, 56)
      .setDepth(42)

    speakButton.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 240, 56),
      Phaser.Geom.Rectangle.Contains,
    )
    speakButton.on('pointerup', () => this.listenPressed())
  }

  private buildPlate() {
    this.add.circle(PLATE.x, PLATE.y + 6, 158, 0x0b1220, 0.55).setDepth(4)
    this.add.circle(PLATE.x, PLATE.y, 150, 0x475569).setDepth(5)
    this.add.circle(PLATE.x, PLATE.y, 122, 0xf1f5f9).setDepth(6)
    this.add.circle(PLATE.x, PLATE.y, 92, 0xe2e8f0).setDepth(6)
  }

  private buildInput() {
    this.input.on(
      'dragstart',
      (_pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.Container) => {
        gameObject.setDepth(400)
        this.tweens.add({
          targets: gameObject,
          scale: 1.15,
          duration: 120,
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
        gameObject.setDepth(100)
        this.tweens.add({ targets: gameObject, scale: 1, duration: 120 })

        const homeX = gameObject.getData('homeX') as number
        const homeY = gameObject.getData('homeY') as number
        this.tweens.add({
          targets: gameObject,
          x: homeX,
          y: homeY,
          duration: 180,
          ease: 'Quad.out',
        })

        const id = gameObject.getData('ingredientId') as string | undefined
        if (!id) {
          return
        }

        if (Phaser.Geom.Circle.Contains(PLATE_HIT, pointer.x, pointer.y)) {
          this.handleDrop(id)
        }
      },
    )
  }

  private buildInputModeToggle() {
    this.modeButtonBg = this.add
      .rectangle(460, 108, 150, 36, 0x1d2d4a)
      .setStrokeStyle(2, 0x3b4d6b)
      .setDepth(60)
      .setInteractive({ useHandCursor: true })

    this.modeButtonText = this.add
      .text(460, 108, '', {
        fontFamily: FONT,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0.5)
      .setDepth(61)

    this.modeButtonBg.on('pointerup', () => this.toggleInputMode())
    this.updateModeButton()
  }

  private updateModeButton() {
    this.modeButtonText.setText(
      currentInputMode === 'drag' ? '🖱️ Arrastrar' : '👆 Apretar',
    )
    this.modeButtonBg.setFillStyle(
      currentInputMode === 'drag' ? 0x1d2d4a : 0x4338ca,
    )
  }

  private toggleInputMode() {
    currentInputMode = currentInputMode === 'drag' ? 'tap' : 'drag'
    saveInputMode(currentInputMode)

    this.trayItems.forEach((item) => {
      this.input.setDraggable(item.container, currentInputMode === 'drag')
    })

    this.updateModeButton()
    sfx.click()
    this.showToast(
      currentInputMode === 'drag' ? 'Modo: arrastrar 🖱️' : 'Modo: apretar 👆',
      '#1d4ed8',
    )
  }

  private buildIntro() {
    const overlay = this.add.container(0, 0).setDepth(1000)
    const bg = this.add.rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.97)
    bg.setInteractive()

    const title = this.add
      .text(270, 250, '🍳 Cocina exprés', {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const instructions = [
      'Escucha al cliente en inglés.',
      'Arrastra los ingredientes al plato.',
      'Tienes 3 vidas y el tiempo se acorta.',
    ].map((line, index) =>
      this.add
        .text(270, 362 + index * 42, line, {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 420 },
        })
        .setOrigin(0.5),
    )

    const buttonBg = this.add.rectangle(270, 620, 340, 78, 0x6366f1)
    const buttonText = this.add
      .text(270, 620, '🎤 Toca para empezar', {
        fontFamily: FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const note = this.add
      .text(
        270,
        700,
        isSpeechSupported()
          ? 'El sonido se activa con este toque.'
          : 'Tu navegador no tiene voz: lee el pedido en pantalla.',
        {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#94a3b8',
          align: 'center',
          wordWrap: { width: 400 },
        },
      )
      .setOrigin(0.5)

    overlay.add([bg, title, ...instructions, buttonBg, buttonText, note])
    bg.once('pointerup', () => this.startGame(overlay))

    if (isSpeechSupported()) {
      this.time.delayedCall(800, () => {
        if (note.active && !hasSpeechVoices()) {
          note.setText(
            'Sin voz instalada en este dispositivo.\nEl pedido se muestra escrito.',
          )
        }
      })
    }
  }

  private startRushRound() {
    if (!this.rush) {
      return
    }

    this.speechReady = true
    this.order = buildRushOrder(this.rush.words)
    this.required = new Map(
      this.order.items.map((item) => [item.word.id, item.quantity] as const),
    )
    this.added = new Map()

    this.clearTray()
    this.clearPlate()
    this.buildTray(this.order, this.rush.words)

    const customer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)]
    this.customerText.setText(customer)
    this.orderText
      .setText(this.order.english)
      .setColor('#0b1220')
      .setFontSize(28)

    this.roundActive = false
    this.speakRushOrder()
  }

  private speakRushOrder() {
    if (!this.rush || !this.order) {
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

  private notifyRushStarted() {
    if (!this.rush || this.rushStarted || this.rushResolved) {
      return
    }
    this.rushStarted = true
    this.roundActive = true

    const wordIds = this.order?.items.map((item) => item.word.id) ?? []
    gameEvents.emit(GameEvent.MicroStarted, {
      round: this.rush.round,
      wordIds,
      phrase: this.order
        ? {
            english: this.order.english,
            spanish: kitchenOrderSpanish(this.order),
          }
        : undefined,
    })
  }

  private finishRush(won: boolean) {
    if (!this.rush || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false

    const wordIds = this.order?.items.map((item) => item.word.id) ?? []
    if (!won) {
      if (this.order) {
        showRushFailure(
          this,
          {
            english: this.order.english,
            spanish: kitchenOrderSpanish(this.order),
          },
          this.rush.round,
          wordIds,
        )
      } else {
        gameEvents.emit(GameEvent.MicroResult, {
          won: false,
          round: this.rush.round,
          wordIds,
        })
      }
      return
    }
    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds,
    })
  }

  private startGame(overlay: Phaser.GameObjects.Container) {
    this.speechReady = true
    sfx.whoosh()
    unlockSpeech()
    overlay.destroy(true)
    this.cameras.main.flash(220, 120, 160, 255)
    this.startedAt = this.time.now
    this.startNextRound()
  }

  private startNextRound() {
    if (this.ended) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloRound())
  }

  private beginSoloRound() {
    if (this.ended) {
      return
    }

    const pool = this.tutor.pool(kitchenIngredients)
    this.roundsPlayed += 1
    this.roundTimeLimit = Math.max(
      MIN_TIME,
      BASE_TIME - (this.roundsPlayed - 1) * TIME_DECREASE,
    )
    this.order = buildOrder(this.roundsPlayed, pool)
    this.required = new Map(
      this.order.items.map(
        (item) => [item.word.id, item.quantity] as const,
      ),
    )
    this.added = new Map()

    this.clearTray()
    this.clearPlate()
    this.hideHint()
    this.buildTray(this.order, pool)

    const customer = CUSTOMERS[Math.floor(Math.random() * CUSTOMERS.length)]
    this.customerText.setText(customer)
    this.orderText.setText(this.order.english).setColor('#0b1220').setFontSize(28)
    this.tweens.add({
      targets: this.orderText,
      scale: { from: 1.06, to: 1 },
      duration: 180,
      ease: 'Quad.out',
    })
    this.updateHud()

    const seconds = Math.ceil(this.roundTimeLimit / 1000)
    this.lastShownSecond = seconds
    this.timerText.setText(`${seconds}s`)
    this.timerFill.scaleX = 1
    this.timerFill.setFillStyle(0x34d399)

    this.roundDeadline = this.game.loop.time + this.roundTimeLimit
    this.roundActive = true

    this.showNewWordHints(this.order)
    this.speakOrder()
  }

  private buildTray(
    order: KitchenOrder,
    pool: VocabWord[] = kitchenIngredients,
  ) {
    const requiredIds = order.items.map((item) => item.word.id)
    const distractors = Phaser.Utils.Array.Shuffle(
      pool.filter((word) => !requiredIds.includes(word.id)),
    ).slice(0, 2)

    const trayWords = Phaser.Utils.Array.Shuffle([
      ...order.items.map((item) => item.word),
      ...distractors,
    ])

    const count = trayWords.length
    const totalWidth = count * TRAY_ICON + (count - 1) * TRAY_GAP
    const startLeft = (WIDTH - totalWidth) / 2

    trayWords.forEach((word, index) => {
      const x = startLeft + TRAY_ICON / 2 + index * (TRAY_ICON + TRAY_GAP)
      this.createTrayItem(word, x, TRAY_Y)
    })
  }

  private createTrayItem(word: VocabWord, x: number, y: number) {
    const container = this.add.container(x, y).setDepth(100)
    const bg = this.add
      .rectangle(0, 0, TRAY_ICON, TRAY_ICON, 0x1d2d4a)
      .setStrokeStyle(2, 0x3b4d6b)
    const emoji = this.add
      .text(0, -2, word.emoji, {
        fontFamily: EMOJI_FONT,
        fontSize: '50px',
      })
      .setOrigin(0.5)
    const badge = this.add
      .text(TRAY_ICON / 2 - 6, -TRAY_ICON / 2 + 6, '', {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#6366f1',
        padding: { left: 6, right: 6, top: 2, bottom: 2 },
      })
      .setOrigin(1, 0)
      .setVisible(false)

    container.add([bg, emoji, badge])
    container.setSize(TRAY_ICON, TRAY_ICON)
    const hitOffset = (TRAY_ICON - TRAY_HIT) / 2
    container.setInteractive(
      new Phaser.Geom.Rectangle(hitOffset, hitOffset, TRAY_HIT, TRAY_HIT),
      Phaser.Geom.Rectangle.Contains,
    )
    container.setData('ingredientId', word.id)
    container.setData('homeX', x)
    container.setData('homeY', y)
    this.input.setDraggable(container, currentInputMode === 'drag')
    container.on('pointerup', () => {
      if (currentInputMode !== 'tap') {
        return
      }
      this.tweens.add({
        targets: container,
        scale: 1.15,
        duration: 80,
        yoyo: true,
      })
      this.handleDrop(word.id)
    })

    this.trayItems.push({ id: word.id, container, badge })
  }

  private handleDrop(id: string) {
    if (this.ended || !this.roundActive || !this.order || this.feedbackActive) {
      return
    }

    const need = this.required.get(id) ?? 0
    const have = this.added.get(id) ?? 0

    if (need === 0 || have >= need) {
      if (this.rush) {
        sfx.error()
        this.finishRush(false)
        return
      }
      this.registerMistake('wrong', id)
      return
    }

    this.added.set(id, have + 1)
    sfx.pop()
    this.cameras.main.shake(45, 0.0012)
    const item = this.order.items.find((entry) => entry.word.id === id)
    if (item) {
      this.spawnPlateItem(item.word)
    }
    this.updateBadge(id, have + 1)

    const complete = this.order.items.every(
      (entry) => (this.added.get(entry.word.id) ?? 0) >= entry.quantity,
    )
    if (complete) {
      if (this.rush) {
        sfx.success()
        this.finishRush(true)
        return
      }
      this.succeedOrder()
    }
  }

  private spawnPlateItem(word: VocabWord) {
    const index = this.plateItems.length
    const columns = [-74, 0, 74]
    const rows = [-34, 34]
    const col = index % 3
    const row = Math.min(1, Math.floor(index / 3))
    const x = PLATE.x + columns[col]
    const y = PLATE.y + rows[row]

    const emoji = this.add
      .text(x, y, word.emoji, { fontFamily: EMOJI_FONT, fontSize: '46px' })
      .setOrigin(0.5)
      .setDepth(20)
      .setScale(0)

    this.tweens.add({ targets: emoji, scale: 1, duration: 220, ease: 'Back.out' })
    this.plateItems.push(emoji)
  }

  private updateBadge(id: string, count: number) {
    const trayItem = this.trayItems.find((item) => item.id === id)
    if (!trayItem) {
      return
    }
    const need = this.required.get(id) ?? 0
    trayItem.badge.setVisible(true).setText(String(count))
    trayItem.badge.setBackgroundColor(count >= need ? '#22c55e' : '#6366f1')
  }

  private succeedOrder() {
    if (!this.roundActive) {
      return
    }
    this.roundActive = false
    this.served += 1
    this.order?.items.forEach((item) => recordHit(item.word.id))
    this.tutor.notifyRoundCompleted()

    const remaining = Math.max(0, this.roundDeadline - this.game.loop.time)
    const gained = 100 + Math.round(remaining / 1000) * 5
    this.score += gained
    this.updateHud()
    sfx.success()
    this.cameras.main.flash(160, 40, 160, 100)
    this.cameras.main.shake(160, 0.004)
    this.showToast(`😋 ¡Perfecto! +${gained}`, '#15803d')

    this.time.delayedCall(700, () => this.startNextRound())
  }

  private registerMistake(reason: 'wrong' | 'timeout', wrongId?: string) {
    if (this.ended) {
      return
    }

    this.lives -= 1
    this.mistakes += 1

    if (reason === 'wrong' && wrongId) {
      if (hasSeenWord(wrongId)) {
        recordError(wrongId)
        this.sessionErrors.add(wrongId)
      }
    } else if (reason === 'timeout' && this.order) {
      this.order.items.forEach((item) => {
        const placed = this.added.get(item.word.id) ?? 0
        if (placed < item.quantity) {
          recordError(item.word.id)
          this.sessionErrors.add(item.word.id)
        }
      })
    }

    this.updateHud()
    sfx.error()
    this.cameras.main.shake(240, 0.008)
    this.cameras.main.flash(180, 140, 20, 20)

    const message =
      reason === 'timeout'
        ? TIMEOUT_REACTIONS[Math.floor(Math.random() * TIMEOUT_REACTIONS.length)]
        : this.wrongReaction(wrongId)
    this.showToast(message, '#b91c1c')

    const english = this.order?.english ?? ''
    const spanish = this.order ? kitchenOrderSpanish(this.order) : ''
    if (reason === 'wrong') {
      this.feedbackActive = true
      this.feedbackStartedAt = this.game.loop.time
      showCorrection(this, english, spanish, CORRECTION_MS, () => {
        this.feedbackActive = false
        if (this.roundActive) {
          this.roundDeadline += this.game.loop.time - this.feedbackStartedAt
        }
      })
    } else {
      showCorrection(this, english, spanish, CORRECTION_MS)
    }

    if (this.lives <= 0) {
      this.roundActive = false
      this.time.delayedCall(CORRECTION_MS + 400, () => this.endGame())
      return
    }

    if (reason === 'timeout') {
      this.roundActive = false
      this.time.delayedCall(CORRECTION_MS + 400, () => this.startNextRound())
    }
  }

  private wrongReaction(wrongId?: string): string {
    const word = kitchenIngredients.find((entry) => entry.id === wrongId)
    const item = word ? word.spanish : 'eso'
    const reaction = WRONG_REACTIONS[Math.floor(Math.random() * WRONG_REACTIONS.length)]
    return reaction(item)
  }

  private showNewWordHints(order: KitchenOrder) {
    const newWords = order.items
      .map((item) => item.word)
      .filter((word) => !hasSeenWord(word.id))

    if (newWords.length === 0) {
      return
    }

    newWords.forEach((word) => markWordSeen(word.id))
    this.showHint(newWords)
    this.pulseTray(newWords.map((word) => word.id))
  }

  private showHint(words: VocabWord[]) {
    this.hideHint()
    sfx.pop()

    const width = 470
    const height = 132
    const container = this.add.container(270, 452).setDepth(600)

    const bg = this.add.graphics()
    bg.fillStyle(0x111c31, 0.98)
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 20)
    bg.lineStyle(2, 0x818cf8, 0.85)
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 20)

    const title = this.add
      .text(0, -height / 2 + 14, '💡 Pista', {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#a5b4fc',
      })
      .setOrigin(0.5, 0)

    const body = this.add
      .text(
        0,
        12,
        words.map((word) => `${word.emoji} ${word.english} = ${word.spanish}`).join('   •   '),
        {
          fontFamily: FONT,
          fontSize: '21px',
          color: '#e6edf7',
          align: 'center',
          wordWrap: { width: width - 44, useAdvancedWrap: true },
        },
      )
      .setOrigin(0.5)

    container.add([bg, title, body])
    container.setSize(width, height)
    container.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, width, height),
      Phaser.Geom.Rectangle.Contains,
    )
    container.once('pointerup', () => this.hideHint())

    this.hintContainer = container
    container.setAlpha(0)
    this.tweens.add({
      targets: container,
      alpha: 1,
      y: 440,
      duration: 220,
      ease: 'Quad.out',
    })

    this.time.delayedCall(3600, () => {
      if (this.hintContainer === container) {
        this.hideHint()
      }
    })
  }

  private hideHint() {
    if (!this.hintContainer) {
      return
    }
    this.tweens.killTweensOf(this.hintContainer)
    this.hintContainer.destroy(true)
    this.hintContainer = null
  }

  private pulseTray(ids: string[]) {
    this.trayItems.forEach((item) => {
      if (!ids.includes(item.id)) {
        return
      }
      this.tweens.add({
        targets: item.container,
        scale: 1.12,
        duration: 260,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.inOut',
      })
    })
  }

  private showToast(message: string, background: string) {
    if (this.reactionToast) {
      this.tweens.killTweensOf(this.reactionToast)
      this.reactionToast.destroy()
      this.reactionToast = null
    }

    const toast = this.add
      .text(270, 470, message, {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#ffffff',
        align: 'center',
        backgroundColor: background,
        padding: { left: 14, right: 14, top: 10, bottom: 10 },
        wordWrap: { width: 400, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(550)
      .setAlpha(0)

    this.reactionToast = toast
    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 482,
      duration: 180,
      ease: 'Quad.out',
    })

    this.time.delayedCall(1600, () => {
      if (this.reactionToast !== toast) {
        return
      }
      this.tweens.add({
        targets: toast,
        alpha: 0,
        y: 496,
        duration: 240,
        onComplete: () => {
          if (this.reactionToast === toast) {
            this.reactionToast = null
          }
          toast.destroy()
        },
      })
    })
  }

  private speakOrder() {
    if (!this.speechReady || !this.order || !hasSpeechVoices()) {
      return
    }
    speakEnglish(this.order.english)
  }

  private listenPressed() {
    if (!this.order) {
      return
    }
    sfx.click()
    if (!hasSpeechVoices()) {
      if (!this.warnedNoVoice) {
        this.warnedNoVoice = true
        this.showToast(
          'Sin voz instalada en este dispositivo. Lee el pedido escrito arriba.',
          '#b45309',
        )
      }
      return
    }
    this.speechReady = true
    speakEnglish(this.order.english)
  }

  private updateHud() {
    const hearts = '❤️'.repeat(Math.max(0, this.lives))
    const lost = '🖤'.repeat(Math.max(0, MAX_LIVES - this.lives))
    this.heartsText.setText(hearts + lost)
    this.scoreText.setText(`${this.score} pts`)
  }

  private clearTray() {
    this.trayItems.forEach((item) => item.container.destroy(true))
    this.trayItems = []
  }

  private clearPlate() {
    this.plateItems.forEach((item) => item.destroy())
    this.plateItems = []
  }

  private endGame() {
    if (this.ended) {
      return
    }
    this.ended = true
    this.roundActive = false
    stopSpeaking()
    sfx.gameOver()
    this.cameras.main.shake(320, 0.01)

    const message = this.buildFinalMessage()
    this.customerText.setText('😵')
    this.orderText.setText(message).setColor('#0b1220').setFontSize(24)

    const result: GameResult = {
      minigameId: KITCHEN_MINIGAME_ID,
      score: this.score,
      correct: this.served,
      total: this.served + this.mistakes,
      durationMs: Math.round(this.time.now - this.startedAt),
      message,
      review: getReviewWordsFor(this.sessionErrors),
    }

    this.time.delayedCall(950, () => gameEvents.emit(GameEvent.Complete, result))
  }

  private buildFinalMessage(): string {
    if (this.served >= 10) {
      return `¡Chef estrella! Serviste ${this.served} pedidos y el restaurante te ficha. ⭐`
    }
    if (this.served >= 5) {
      return `Buen servicio: ${this.served} pedidos correctos. Los clientes sonríen. 😋`
    }
    if (this.served >= 1) {
      return `Serviste ${this.served} pedido(s) y el cliente sobrevivió. 😅`
    }
    return 'El cliente se volvió a casa sin comer. La cocina huele a humo. 🔥'
  }
}
