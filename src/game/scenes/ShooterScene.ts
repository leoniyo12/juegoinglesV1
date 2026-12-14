import * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import {
  hasSpeechVoices,
  isSpeechSupported,
  speakEnglish,
  stopSpeaking,
  unlockSpeech,
} from '../speech'
import { kitchenIngredients } from '../kitchen/order'
import {
  getReviewWordsFor,
  pickWeightedWord,
  recordError,
  recordHit,
} from '../progress'
import { sfx } from '../sfx'
import { TutorSession } from '../tutor/TutorSession'
import { CORRECTION_MS, showCorrection } from '../tutor/feedback'
import { showRushFailure } from '../tutor/rushFail'
import type { RushMicroInput } from '../rush/types'
import type { GameResult, VocabWord } from '../../types'

export const SHOOTER_SCENE_KEY = 'ShooterScene'
export const SHOOTER_MINIGAME_ID = 'shooter'

const WIDTH = 540
const HEIGHT = 960
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const DANGER_Y = 852
const BASE_SPEED = 130
const SPEED_STEP = 15
const MAX_SPEED = 340
const MAX_LIVES = 3
const MIN_WORDS = 4
const MAX_WAVE = 4
const LANES = [90, 210, 330, 450]

const MISS_REACTIONS = [
  (word: string) => `¡${word} se escapó! El emoji ya está en otra ciudad. 🏃`,
  (word: string) => `Se te fue ${word}. Hasta el emoji se rió de ti. 😂`,
  (word: string) => `¡Plof! ${word} cruzó la línea. −1 vida. 💔`,
  (word: string) => `El emoji de ${word} celebró su escape. 🎉`,
]

interface Enemy {
  word: VocabWord
  isTarget: boolean
  container: Phaser.GameObjects.Container
  baseX: number
  phase: number
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const temp = copy[index]
    copy[index] = copy[swapIndex]
    copy[swapIndex] = temp
  }
  return copy
}

export class ShooterScene extends Phaser.Scene {
  private pool: VocabWord[] = []
  private enemies: Enemy[] = []
  private lives = MAX_LIVES
  private score = 0
  private combo = 0
  private bestCombo = 0
  private hits = 0
  private misses = 0
  private sessionErrors = new Set<string>()
  private roundActive = false
  private ended = false
  private speed = BASE_SPEED
  private startedAt = 0
  private lastTargetId = ''
  private target: VocabWord | null = null
  private speechReady = false
  private toast: Phaser.GameObjects.Text | null = null
  private heartsText!: Phaser.GameObjects.Text
  private scoreText!: Phaser.GameObjects.Text
  private comboText!: Phaser.GameObjects.Text
  private promptLabel!: Phaser.GameObjects.Text
  private promptValue!: Phaser.GameObjects.Text
  private speakButton!: Phaser.GameObjects.Container
  private rush: RushMicroInput | null = null
  private rushStarted = false
  private rushResolved = false
  private rushFallSpeed = 0
  private tutor!: TutorSession

  constructor() {
    super({ key: SHOOTER_SCENE_KEY })
  }

  init(data?: Partial<RushMicroInput> & { mode?: string }) {
    this.rush = data && data.mode === 'rush' ? (data as RushMicroInput) : null
  }

  create() {
    this.tutor = new TutorSession(this, SHOOTER_MINIGAME_ID)
    this.pool = this.rush ? this.rush.words : this.tutor.pool(kitchenIngredients)
    this.enemies = []
    this.lives = MAX_LIVES
    this.score = 0
    this.combo = 0
    this.bestCombo = 0
    this.hits = 0
    this.misses = 0
    this.sessionErrors.clear()
    this.roundActive = false
    this.ended = false
    this.speed = BASE_SPEED
    this.startedAt = 0
    this.lastTargetId = ''
    this.target = null
    this.speechReady = false
    this.toast = null
    this.rushStarted = false
    this.rushResolved = false
    this.rushFallSpeed = 0

    this.buildBackground()

    this.events.once('shutdown', () => {
      stopSpeaking()
    })

    if (this.rush) {
      this.buildPrompt()
      this.buildDangerLine()
      this.startRushWave()
      return
    }

    this.tutor.initSolo()

    if (this.pool.length < MIN_WORDS) {
      this.buildLockedOverlay()
      return
    }

    this.buildHud()
    this.buildPrompt()
    this.buildDangerLine()
    this.buildIntro()
  }

  update(time: number, delta: number) {
    if (this.rush) {
      this.updateRush(time, delta)
      return
    }
    if (this.ended || !this.roundActive) {
      return
    }

    const dt = Math.min(delta, 50) / 1000

    for (const enemy of [...this.enemies]) {
      enemy.container.y += this.speed * dt
      enemy.container.x =
        enemy.baseX + Math.sin(time * 0.003 + enemy.phase) * 9
      enemy.container.rotation =
        Math.sin(time * 0.003 + enemy.phase) * 0.06

      if (enemy.container.y >= DANGER_Y) {
        if (enemy.isTarget) {
          this.targetEscaped(enemy)
          return
        }
        this.removeEnemy(enemy)
      }
    }
  }

  private buildBackground() {
    this.cameras.main.setBackgroundColor('#070b16')

    const bg = this.add.graphics().setDepth(-10)
    bg.fillStyle(0x0b1220, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)
    bg.fillStyle(0x101a30, 1)
    bg.fillRect(0, 420, WIDTH, HEIGHT - 420)

    for (let index = 0; index < 44; index += 1) {
      const x = Math.random() * WIDTH
      const y = Math.random() * DANGER_Y
      const radius = Math.random() * 1.6 + 0.4
      this.add
        .circle(x, y, radius, 0x93c5fd, Math.random() * 0.5 + 0.15)
        .setDepth(-5)
    }

    for (let index = 0; index < 10; index += 1) {
      const x = Math.random() * WIDTH
      const streak = this.add
        .rectangle(x, -80 - Math.random() * HEIGHT, 2, 70, 0x93c5fd, 0.12)
        .setDepth(-6)
      this.tweens.add({
        targets: streak,
        y: HEIGHT + 80,
        duration: 900 + Math.random() * 1100,
        delay: Math.random() * 900,
        repeat: -1,
        ease: 'Linear',
      })
    }
  }

  private buildHud() {
    this.heartsText = this.add
      .text(30, 18, '', { fontFamily: EMOJI_FONT, fontSize: '26px' })
      .setDepth(50)

    this.scoreText = this.add
      .text(WIDTH - 30, 16, '0', {
        fontFamily: FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(1, 0)
      .setDepth(50)

    this.comboText = this.add
      .text(270, 18, '', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#34d399',
      })
      .setOrigin(0.5, 0)
      .setDepth(50)

    this.updateHud()
  }

  private buildPrompt() {
    const panel = this.add.graphics().setDepth(50)
    panel.fillStyle(0x111c31, 0.96)
    panel.fillRoundedRect(70, 78, 400, 92, 20)
    panel.lineStyle(2, 0x2b3a5a, 1)
    panel.strokeRoundedRect(70, 78, 400, 92, 20)

    this.promptLabel = this.add
      .text(270, 96, 'Escucha la palabra', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#94a3b8',
      })
      .setOrigin(0.5, 0)
      .setDepth(51)

    this.promptValue = this.add
      .text(270, 132, '', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0.5)
      .setDepth(52)
      .setVisible(false)

    const buttonBg = this.add.rectangle(0, 0, 230, 50, 0x6366f1)
    const buttonLabel = this.add
      .text(0, 0, '🔊 Repetir', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    this.speakButton = this.add
      .container(270, 132, [buttonBg, buttonLabel])
      .setSize(230, 50)
      .setDepth(52)

    this.speakButton.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 230, 50),
      Phaser.Geom.Rectangle.Contains,
    )
    this.speakButton.on('pointerdown', () => this.repeatWord())
  }

  private buildDangerLine() {
    const glow = this.add
      .rectangle(270, DANGER_Y, WIDTH, 18, 0xef4444, 0.12)
      .setDepth(4)
    const line = this.add
      .rectangle(270, DANGER_Y, WIDTH, 4, 0xef4444, 0.85)
      .setDepth(5)

    this.add
      .text(270, DANGER_Y - 20, 'LÍNEA DE DEFENSA', {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f87171',
      })
      .setOrigin(0.5)
      .setDepth(5)

    this.tweens.add({
      targets: [glow, line],
      alpha: 0.4,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    })
  }

  private buildIntro() {
    const overlay = this.add.container(0, 0).setDepth(1000)
    const bg = this.add.rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.97)
    bg.setInteractive()

    const title = this.add
      .text(270, 210, '🎯 Shooter de palabras', {
        fontFamily: FONT,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
      })
      .setOrigin(0.5)

    const lines = [
      'Escucha la palabra en inglés.',
      'Toca el emoji correcto antes de que cruce la línea.',
      'Aciertos seguidos = combo y más velocidad.',
      '3 vidas. Solo palabras que viste en Cocina exprés.',
    ].map((line, index) =>
      this.add
        .text(270, 320 + index * 42, line, {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#cbd5e1',
          align: 'center',
          wordWrap: { width: 440 },
        })
        .setOrigin(0.5),
    )

    const buttonBg = this.add.rectangle(270, 606, 360, 78, 0x6366f1)
    const buttonText = this.add
      .text(270, 606, '🎤 Toca para empezar', {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    const note = this.add
      .text(270, 684, this.speechNote(), {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#94a3b8',
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5)

    overlay.add([bg, title, ...lines, buttonBg, buttonText, note])
    bg.once('pointerup', () => this.startGame(overlay))
  }

  private buildLockedOverlay() {
    const missing = Math.max(0, MIN_WORDS - this.pool.length)
    const titleText =
      this.pool.length === 0
        ? '🔒 Sin palabras todavía'
        : missing === 1
          ? '🔒 Te falta 1 palabra'
          : `🔒 Te faltan ${missing} palabras`
    const messageText =
      this.pool.length === 0
        ? `Necesitas ${MIN_WORDS} palabras de cocina vistas para jugar. Descúbrelas en Cocina exprés.`
        : `El shooter se desbloquea con ${MIN_WORDS} palabras de cocina vistas. Llevas ${this.pool.length} y te ${missing === 1 ? 'falta 1' : `faltan ${missing}`}. Sigue jugando a Cocina exprés.`

    const overlay = this.add.container(0, 0).setDepth(1000)
    const bg = this.add.rectangle(270, HEIGHT / 2, WIDTH, HEIGHT, 0x070b14, 0.97)
    bg.setInteractive()

    const title = this.add
      .text(270, 290, titleText, {
        fontFamily: FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
        wordWrap: { width: 440 },
      })
      .setOrigin(0.5)

    const message = this.add
      .text(270, 400, messageText, {
        fontFamily: FONT,
        fontSize: '21px',
        color: '#cbd5e1',
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5)

    const buttonBg = this.add.rectangle(270, 560, 320, 74, 0x6366f1)
    const buttonText = this.add
      .text(270, 560, '← Volver al menú', {
        fontFamily: FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)

    overlay.add([bg, title, message, buttonBg, buttonText])

    const exit = () => gameEvents.emit(GameEvent.Exit)
    bg.once('pointerup', exit)
    buttonBg.setInteractive({ useHandCursor: true })
    buttonBg.on('pointerup', exit)
    buttonText.setInteractive({ useHandCursor: true })
    buttonText.on('pointerup', exit)
  }

  private speechNote(): string {
    if (!isSpeechSupported()) {
      return 'Sin voz en este navegador: verás la palabra escrita.'
    }
    if (!hasSpeechVoices()) {
      return 'Sin voz instalada: verás la palabra escrita. Puedes jugar igual.'
    }
    return 'El sonido se activa con este toque.'
  }

  private updateRush(time: number, delta: number) {
    if (this.ended || this.rushResolved || !this.roundActive) {
      return
    }

    const dt = Math.min(delta, 50) / 1000

    for (const enemy of [...this.enemies]) {
      enemy.container.y += this.rushFallSpeed * dt
      enemy.container.x =
        enemy.baseX + Math.sin(time * 0.003 + enemy.phase) * 9
      enemy.container.rotation =
        Math.sin(time * 0.003 + enemy.phase) * 0.06

      if (enemy.container.y >= DANGER_Y) {
        if (enemy.isTarget) {
          this.finishRush(false)
          return
        }
        this.removeEnemy(enemy)
      }
    }
  }

  private startRushWave() {
    if (!this.rush || this.pool.length === 0) {
      this.finishRush(false)
      return
    }

    const target = pickWeightedWord(this.pool) ?? this.pool[0]
    this.target = target

    const waveSize = Math.min(MAX_WAVE, this.pool.length)
    const others = shuffle(
      this.pool.filter((word) => word.id !== target.id),
    ).slice(0, waveSize - 1)
    const entries: { word: VocabWord; isTarget: boolean }[] = [
      { word: target, isTarget: true },
      ...others.map((word) => ({ word, isTarget: false })),
    ]
    const shuffled = shuffle(entries)
    const lanes = shuffle([...LANES]).slice(0, shuffled.length)
    const startY = 260
    this.rushFallSpeed =
      (DANGER_Y - startY) / Math.max(1, this.rush.durationMs / 1000)

    shuffled.forEach((entry, index) => {
      this.spawnEnemy(entry.word, entry.isTarget, lanes[index], startY, true)
    })

    this.updatePrompt()
    this.roundActive = false
    this.speakRushTarget()
  }

  private speakRushTarget() {
    if (!this.rush || !this.target) {
      return
    }

    const start = () => this.notifyRushStarted()

    if (!hasSpeechVoices()) {
      start()
      return
    }

    speakEnglish(this.target.english, { onStart: start })
    this.time.delayedCall(750, start)
  }

  private notifyRushStarted() {
    if (!this.rush || this.rushStarted || this.rushResolved) {
      return
    }
    this.rushStarted = true
    this.roundActive = true

    gameEvents.emit(GameEvent.MicroStarted, {
      round: this.rush.round,
      wordIds: this.target ? [this.target.id] : [],
      phrase: this.target
        ? { english: this.target.english, spanish: this.target.spanish }
        : undefined,
    })
  }

  private finishRush(won: boolean) {
    if (!this.rush || this.rushResolved) {
      return
    }
    this.rushResolved = true
    this.roundActive = false
    const target = this.target

    if (!won) {
      showRushFailure(
        this,
        target
          ? { english: target.english, spanish: target.spanish }
          : { english: 'La palabra', spanish: 'The word' },
        this.rush.round,
        target ? [target.id] : [],
      )
      return
    }

    gameEvents.emit(GameEvent.MicroResult, {
      won,
      round: this.rush.round,
      wordIds: target ? [target.id] : [],
    })
  }

  private startGame(overlay: Phaser.GameObjects.Container) {
    this.speechReady = true
    sfx.whoosh()
    unlockSpeech()
    overlay.destroy(true)
    this.cameras.main.flash(220, 90, 140, 255)
    this.startedAt = this.time.now
    this.updateHud()
    this.startRound()

    const go = this.add
      .text(270, 470, '¡YA!', {
        fontFamily: FONT,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(0.5)
      .setDepth(900)
      .setScale(0.4)
      .setAlpha(0)

    this.tweens.add({
      targets: go,
      scale: 1.2,
      alpha: 1,
      duration: 150,
      ease: 'Back.out',
    })
    this.tweens.add({
      targets: go,
      alpha: 0,
      scale: 1.7,
      delay: 240,
      duration: 220,
      onComplete: () => go.destroy(),
    })
  }

  private startRound() {
    if (this.ended) {
      return
    }
    this.tutor.prepareSoloRound(() => this.beginSoloRound())
  }

  private beginSoloRound() {
    if (this.ended) {
      return
    }
    this.pool = this.rush ? this.rush.words : this.tutor.pool(kitchenIngredients)
    if (this.pool.length === 0) {
      this.endGame()
      return
    }

    this.clearEnemies(true)

    const target = this.pickTarget()
    this.target = target
    this.lastTargetId = target.id

    const waveSize = Math.min(MAX_WAVE, this.pool.length)
    const others = shuffle(
      this.pool.filter((word) => word.id !== target.id),
    ).slice(0, waveSize - 1)

    const entries: { word: VocabWord; isTarget: boolean }[] = [
      { word: target, isTarget: true },
      ...others.map((word) => ({ word, isTarget: false })),
    ]
    const shuffled = shuffle(entries)
    const lanes = shuffle([...LANES]).slice(0, shuffled.length)

    shuffled.forEach((entry, index) => {
      const startY = -90 - Math.random() * 150
      this.spawnEnemy(entry.word, entry.isTarget, lanes[index], startY)
    })

    this.updatePrompt()
    this.updateHud()
    this.roundActive = true
    this.announceTarget()
  }

  private pickTarget(): VocabWord {
    return pickWeightedWord(this.pool, this.lastTargetId) ?? this.pool[0]
  }

  private spawnEnemy(
    word: VocabWord,
    isTarget: boolean,
    x: number,
    y: number,
    instant = false,
  ) {
    const container = this.add.container(x, y).setDepth(10)
    const glow = this.add.circle(0, 0, 44, 0x1e293b, 0.7)
    const body = this.add
      .circle(0, 0, 38, 0x111c31, 1)
      .setStrokeStyle(3, 0x60a5fa)
    const emoji = this.add
      .text(0, -1, word.emoji, { fontFamily: EMOJI_FONT, fontSize: '44px' })
      .setOrigin(0.5)

    container.add([glow, body, emoji])
    container.setSize(84, 84)

    const hitOffset = (84 - 104) / 2
    container.setInteractive(
      new Phaser.Geom.Rectangle(hitOffset, hitOffset, 104, 104),
      Phaser.Geom.Rectangle.Contains,
    )

    const enemy: Enemy = {
      word,
      isTarget,
      container,
      baseX: x,
      phase: Math.random() * Math.PI * 2,
    }
    container.on('pointerdown', () => this.handleEnemyTap(enemy))
    this.enemies.push(enemy)

    if (instant) {
      container.setScale(1)
      container.setAlpha(1)
      return
    }

    container.setScale(0.3)
    container.setAlpha(0)
    this.tweens.add({
      targets: container,
      scale: 1,
      alpha: 1,
      duration: 220,
      ease: 'Back.out',
    })
  }

  private handleEnemyTap(enemy: Enemy) {
    if (this.ended || !this.roundActive) {
      return
    }

    if (this.rush) {
      if (enemy.isTarget) {
        sfx.explosion()
        this.finishRush(true)
      } else {
        sfx.error()
        this.showWrongEffect(enemy.container.x, enemy.container.y)
        this.finishRush(false)
      }
      return
    }

    if (enemy.isTarget) {
      this.targetHit(enemy)
    } else {
      this.wrongTap(enemy)
    }
  }

  private targetHit(enemy: Enemy) {
    if (!this.roundActive) {
      return
    }
    this.roundActive = false

    this.hits += 1
    this.combo += 1
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    recordHit(enemy.word.id)
    this.tutor.notifyRoundCompleted()

    const points = 100 + Math.min(this.combo, 10) * 25
    this.score += points
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_STEP)

    const x = enemy.container.x
    const y = enemy.container.y
    this.removeEnemy(enemy)
    this.explodeAt(x, y, 0x34d399)
    this.floatScore(x, y, points)
    sfx.explosion()
    if (this.combo >= 2) {
      sfx.combo(this.combo)
      this.showComboPop()
    } else {
      sfx.success()
    }

    this.cameras.main.flash(90, 80, 200, 140)
    this.cameras.main.shake(130, 0.005)
    this.clearEnemies(true)
    this.updateHud()

    this.time.delayedCall(380, () => this.startRound())
  }

  private wrongTap(enemy: Enemy) {
    if (!this.roundActive) {
      return
    }
    this.roundActive = false

    if (this.target) {
      recordError(this.target.id)
      this.sessionErrors.add(this.target.id)
    }

    this.lives -= 1
    this.misses += 1
    this.combo = 0

    sfx.error()
    this.cameras.main.shake(240, 0.009)
    this.showWrongEffect(enemy.container.x, enemy.container.y)

    const target = this.target
    const message = target
      ? `¡Era ${target.english}! (${target.spanish}) −1 vida 💔`
      : '¡Emoji equivocado! −1 vida 💔'
    this.showToast(message, '#b91c1c')

    this.clearEnemies(true)
    this.updateHud()
    if (target) {
      showCorrection(
        this,
        target.english,
        target.spanish,
        CORRECTION_MS,
      )
    }

    const delay = CORRECTION_MS + 300
    if (this.lives <= 0) {
      this.time.delayedCall(delay, () => this.endGame())
      return
    }
    this.time.delayedCall(delay, () => this.startRound())
  }

  private targetEscaped(enemy: Enemy) {
    if (!this.roundActive) {
      return
    }
    this.roundActive = false

    this.misses += 1
    this.lives -= 1
    this.combo = 0
    recordError(enemy.word.id)
    this.sessionErrors.add(enemy.word.id)

    const word = enemy.word.english
    this.removeEnemy(enemy)
    sfx.error()
    this.cameras.main.flash(200, 150, 20, 20)
    this.cameras.main.shake(280, 0.009)

    const reaction = MISS_REACTIONS[Math.floor(Math.random() * MISS_REACTIONS.length)]
    this.showToast(reaction(word), '#b91c1c')
    this.clearEnemies(true)
    this.updateHud()
    showCorrection(
      this,
      enemy.word.english,
      enemy.word.spanish,
      CORRECTION_MS,
    )

    const delay = CORRECTION_MS + 300
    if (this.lives <= 0) {
      this.time.delayedCall(delay, () => this.endGame())
      return
    }
    this.time.delayedCall(delay, () => this.startRound())
  }

  private removeEnemy(enemy: Enemy) {
    const index = this.enemies.indexOf(enemy)
    if (index >= 0) {
      this.enemies.splice(index, 1)
    }
    if (enemy.container.active) {
      enemy.container.destroy()
    }
  }

  private clearEnemies(fade: boolean) {
    const list = this.enemies
    this.enemies = []
    list.forEach((enemy) => {
      if (!enemy.container.active) {
        return
      }
      if (fade) {
        this.tweens.add({
          targets: enemy.container,
          alpha: 0,
          scale: 0.5,
          duration: 220,
          onComplete: () => enemy.container.destroy(),
        })
      } else {
        enemy.container.destroy()
      }
    })
  }

  private updatePrompt() {
    if (!this.target) {
      return
    }
    if (hasSpeechVoices()) {
      this.promptLabel.setText('Escucha la palabra')
      this.promptValue.setVisible(false)
      this.speakButton.setVisible(true)
    } else {
      this.promptLabel.setText('Lee la palabra')
      this.promptValue.setText(this.target.english).setVisible(true)
      this.speakButton.setVisible(false)
    }
  }

  private announceTarget() {
    if (!this.target || !this.speechReady) {
      return
    }
    if (hasSpeechVoices()) {
      speakEnglish(this.target.english)
    }
  }

  private repeatWord() {
    if (this.target && hasSpeechVoices()) {
      speakEnglish(this.target.english)
    }
  }

  private updateHud() {
    this.heartsText.setText(
      '❤️'.repeat(Math.max(0, this.lives)) +
        '🖤'.repeat(Math.max(0, MAX_LIVES - this.lives)),
    )
    this.scoreText.setText(String(this.score))
    this.comboText.setText(this.combo >= 2 ? `🔥 x${this.combo}` : '')
  }

  private explodeAt(x: number, y: number, color: number) {
    const ring = this.add.graphics().setDepth(40)
    ring.lineStyle(4, color, 1)
    ring.strokeCircle(0, 0, 26)
    ring.setPosition(x, y)
    this.tweens.add({
      targets: ring,
      scale: 2.6,
      alpha: 0,
      duration: 420,
      ease: 'Quad.out',
      onComplete: () => ring.destroy(),
    })

    for (let index = 0; index < 12; index += 1) {
      const angle = Math.random() * Math.PI * 2
      const distance = 30 + Math.random() * 70
      const dot = this.add
        .circle(x, y, 3 + Math.random() * 4, color, 1)
        .setDepth(39)
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        alpha: 0,
        scale: 0.2,
        duration: 360 + Math.random() * 240,
        ease: 'Quad.out',
        onComplete: () => dot.destroy(),
      })
    }
  }

  private floatScore(x: number, y: number, points: number) {
    const label = this.add
      .text(x, y - 16, `+${points}`, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#a7f3d0',
      })
      .setOrigin(0.5)
      .setDepth(46)

    this.tweens.add({
      targets: label,
      y: y - 86,
      alpha: 0,
      duration: 720,
      ease: 'Quad.out',
      onComplete: () => label.destroy(),
    })
  }

  private showComboPop() {
    const pop = this.add
      .text(270, 212, `COMBO x${this.combo}`, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#34d399',
      })
      .setOrigin(0.5)
      .setDepth(45)
      .setScale(0.5)
      .setAlpha(0)

    this.tweens.add({
      targets: pop,
      scale: 1.1,
      alpha: 1,
      duration: 160,
      ease: 'Back.out',
    })
    this.tweens.add({
      targets: pop,
      alpha: 0,
      y: 182,
      delay: 420,
      duration: 260,
      onComplete: () => pop.destroy(),
    })
  }

  private showWrongEffect(x: number, y: number) {
    const cross = this.add
      .text(x, y, '✖', {
        fontFamily: FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: '#ef4444',
      })
      .setOrigin(0.5)
      .setDepth(46)

    this.tweens.add({
      targets: cross,
      scale: 1.4,
      alpha: 0,
      duration: 320,
      ease: 'Quad.out',
      onComplete: () => cross.destroy(),
    })

    this.cameras.main.flash(120, 120, 20, 20)
  }

  private showToast(message: string, background: string) {
    if (this.toast) {
      this.tweens.killTweensOf(this.toast)
      this.toast.destroy()
      this.toast = null
    }

    const toast = this.add
      .text(270, 772, message, {
        fontFamily: FONT,
        fontSize: '20px',
        color: '#ffffff',
        align: 'center',
        backgroundColor: background,
        padding: { left: 14, right: 14, top: 10, bottom: 10 },
        wordWrap: { width: 460, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setAlpha(0)

    this.toast = toast
    this.tweens.add({
      targets: toast,
      alpha: 1,
      y: 784,
      duration: 160,
      ease: 'Quad.out',
    })

    this.time.delayedCall(1500, () => {
      if (this.toast !== toast) {
        return
      }
      this.tweens.add({
        targets: toast,
        alpha: 0,
        y: 798,
        duration: 240,
        onComplete: () => {
          if (this.toast === toast) {
            this.toast = null
          }
          toast.destroy()
        },
      })
    })
  }

  private endGame() {
    if (this.ended) {
      return
    }
    this.ended = true
    this.roundActive = false
    stopSpeaking()
    sfx.gameOver()
    this.cameras.main.shake(360, 0.012)
    this.clearEnemies(false)

    const message = this.buildFinalMessage()
    this.promptLabel.setText('Fin del juego')
    this.promptValue.setText('¡Gracias por jugar!').setVisible(true)
    this.speakButton.setVisible(false)
    this.showToast(message, '#1d4ed8')

    const result: GameResult = {
      minigameId: SHOOTER_MINIGAME_ID,
      score: this.score,
      correct: this.hits,
      total: this.hits + this.misses,
      durationMs: Math.round(this.time.now - this.startedAt),
      message,
      review: getReviewWordsFor(this.sessionErrors),
    }

    this.time.delayedCall(950, () => gameEvents.emit(GameEvent.Complete, result))
  }

  private buildFinalMessage(): string {
    if (this.hits >= 20) {
      return `¡Modo francotirador! ${this.hits} aciertos y combo máximo x${this.bestCombo}. 🎯`
    }
    if (this.hits >= 10) {
      return `Buen disparo: ${this.hits} aciertos y combo máximo x${this.bestCombo}. 🔫`
    }
    if (this.hits >= 4) {
      return `Vas mejorando: ${this.hits} aciertos. Combo máximo x${this.bestCombo}. 😎`
    }
    return `Solo ${this.hits} acierto(s). Los emojis ganaron esta vez. 😅`
  }
}
