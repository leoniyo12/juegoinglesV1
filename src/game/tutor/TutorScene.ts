import * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import { hasSpeechVoices, speakEnglish, unlockSpeech } from '../speech'
import { sfx } from '../sfx'
import { createClothingGraphics } from '../luggage/draw'
import type { VocabWord } from '../../types'

export const TUTOR_SCENE_KEY = 'TutorScene'

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
const PAGE_SIZE = 8

export interface TutorPayload {
  title: string
  subtitle?: string
  words: VocabWord[]
  example: { english: string; spanish: string } | null
  closeLabel: string
  requestId?: number | null
}

interface PausedScene extends Phaser.Scene {
  onTutorPause?: () => void
  onTutorResume?: () => void
}

export class TutorScene extends Phaser.Scene {
  private payload: TutorPayload | null = null
  private page = 0
  private pausedKeys: string[] = []
  private cardsLayer: Phaser.GameObjects.Container | null = null
  private pageButtons: Phaser.GameObjects.GameObject[] = []

  constructor() {
    super({ key: TUTOR_SCENE_KEY })
  }

  init(data: TutorPayload) {
    this.payload = data
    this.page = 0
    this.pausedKeys = []
    this.cardsLayer = null
    this.pageButtons = []
  }

  create() {
    if (!this.payload) {
      this.scene.stop()
      return
    }
    this.scene.bringToTop()
    this.cameras.main.setBackgroundColor('#070b14')
    this.buildHeader()
    this.renderPage()
    this.buildExample()
    this.buildFooter()
    this.pauseOthers()
  }

  private pauseOthers() {
    const scenes = this.scene.manager.getScenes(true)
    for (const scene of scenes) {
      if (scene === this) {
        continue
      }
      const key = scene.sys.settings.key
      if (key === TUTOR_SCENE_KEY) {
        continue
      }
      ;(scene as PausedScene).onTutorPause?.()
      this.scene.pause(key)
      this.pausedKeys.push(key)
    }
  }

  private close() {
    const requestId = this.payload?.requestId ?? null
    const keys = this.pausedKeys
    this.pausedKeys = []
    for (const key of keys) {
      this.scene.resume(key)
      ;(this.scene.get(key) as PausedScene | null)?.onTutorResume?.()
    }
    gameEvents.emit(GameEvent.TutorClosed, { requestId })
    this.scene.stop()
  }

  private buildHeader() {
    if (!this.payload) {
      return
    }
    this.add
      .text(270, 70, this.payload.title, {
        fontFamily: FONT,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#f8fafc',
        align: 'center',
        wordWrap: { width: 480, useAdvancedWrap: true },
      })
      .setOrigin(0.5)
    this.add
      .text(
        270,
        106,
        this.payload.subtitle ?? 'Toca 🔊 para escuchar',
        {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#94a3b8',
          align: 'center',
        },
      )
      .setOrigin(0.5)
  }

  private renderPage() {
    if (!this.payload) {
      return
    }
    this.cardsLayer?.destroy(true)
    this.pageButtons.forEach((item) => item.destroy())
    this.pageButtons = []

    const layer = this.add.container(0, 0)
    this.cardsLayer = layer
    const words = this.payload.words
    const pageCount = Math.max(1, Math.ceil(words.length / PAGE_SIZE))
    if (this.page >= pageCount) {
      this.page = pageCount - 1
    }
    const pageWords = words.slice(
      this.page * PAGE_SIZE,
      this.page * PAGE_SIZE + PAGE_SIZE,
    )

    pageWords.forEach((word, index) => {
      const col = index % 2
      const row = Math.floor(index / 2)
      const x = col === 0 ? 142 : 398
      const y = 176 + row * 116
      layer.add(this.createCard(word, x, y))
    })

    if (pageCount > 1) {
      const prev = this.add
        .rectangle(190, 606, 56, 40, 0x1d2d4a)
        .setStrokeStyle(2, 0x3b4d6b)
        .setInteractive({ useHandCursor: true })
      const prevLabel = this.add
        .text(190, 606, '‹', {
          fontFamily: FONT,
          fontSize: '28px',
          color: '#e6edf7',
        })
        .setOrigin(0.5)
      const next = this.add
        .rectangle(350, 606, 56, 40, 0x1d2d4a)
        .setStrokeStyle(2, 0x3b4d6b)
        .setInteractive({ useHandCursor: true })
      const nextLabel = this.add
        .text(350, 606, '›', {
          fontFamily: FONT,
          fontSize: '28px',
          color: '#e6edf7',
        })
        .setOrigin(0.5)
      const pageText = this.add
        .text(270, 606, `${this.page + 1}/${pageCount}`, {
          fontFamily: FONT,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#cbd5e1',
        })
        .setOrigin(0.5)
      this.pageButtons = [prev, prevLabel, next, nextLabel, pageText]

      prev.on('pointerup', () => {
        this.page = (this.page - 1 + pageCount) % pageCount
        this.renderPage()
      })
      next.on('pointerup', () => {
        this.page = (this.page + 1) % pageCount
        this.renderPage()
      })
    }
  }

  private createCard(word: VocabWord, x: number, y: number) {
    const card = this.add.container(x, y)
    const bg = this.add.graphics()
    bg.fillStyle(0x16233b, 1)
    bg.fillRoundedRect(-120, -54, 240, 108, 18)
    bg.lineStyle(2, 0x3b4d6b, 1)
    bg.strokeRoundedRect(-120, -54, 240, 108, 18)
    card.add(bg)

    let image: Phaser.GameObjects.GameObject
    if (word.color) {
      image = this.add
        .circle(-84, 0, 21, Number.parseInt(word.color.slice(1), 16))
        .setStrokeStyle(3, 0xf8fafc, 0.9)
    } else if (word.pack === 'clothing') {
      image = createClothingGraphics(this, word.id, 0x93c5fd, 0.52)
      ;(image as Phaser.GameObjects.Graphics).setPosition(-84, 0)
    } else {
      image = this.add
        .text(-84, 0, word.emoji, {
          fontFamily: EMOJI_FONT,
          fontSize: '40px',
        })
        .setOrigin(0.5)
    }
    card.add(image)

    const english = this.add
      .text(-52, -14, word.english, {
        fontFamily: FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#e6edf7',
      })
      .setOrigin(0, 0.5)
    const spanish = this.add
      .text(-52, 14, word.spanish, {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#94a3b8',
      })
      .setOrigin(0, 0.5)
    card.add([english, spanish])

    const listen = this.add
      .circle(92, 0, 21, 0x6366f1)
      .setInteractive({ useHandCursor: true })
    const listenIcon = this.add
      .text(92, 0, '🔊', {
        fontFamily: EMOJI_FONT,
        fontSize: '18px',
      })
      .setOrigin(0.5)
    card.add([listen, listenIcon])

    listen.on('pointerup', () => this.speak(word.english))

    return card
  }

  private speak(text: string) {
    unlockSpeech()
    if (!hasSpeechVoices()) {
      return
    }
    sfx.click()
    speakEnglish(text)
  }

  private buildExample() {
    if (!this.payload?.example) {
      return
    }
    const example = this.payload.example
    const panel = this.add.graphics()
    panel.fillStyle(0x111c31, 1)
    panel.fillRoundedRect(40, 652, 460, 136, 20)
    panel.lineStyle(2, 0x2b3a5a, 1)
    panel.strokeRoundedRect(40, 652, 460, 136, 20)

    this.add
      .text(58, 670, 'Ejemplo:', {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#a5b4fc',
      })
      .setOrigin(0, 0.5)

    this.add
      .text(58, 704, example.english, {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#f8fafc',
        wordWrap: { width: 360, useAdvancedWrap: true },
      })
      .setOrigin(0, 0.5)

    this.add
      .text(58, 752, example.spanish, {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#cbd5e1',
        wordWrap: { width: 400, useAdvancedWrap: true },
      })
      .setOrigin(0, 0.5)

    const listen = this.add
      .circle(464, 704, 20, 0x6366f1)
      .setInteractive({ useHandCursor: true })
    const icon = this.add
      .text(464, 704, '🔊', {
        fontFamily: EMOJI_FONT,
        fontSize: '18px',
      })
      .setOrigin(0.5)
    listen.on('pointerup', () => this.speak(example.english))
    void icon
  }

  private buildFooter() {
    if (!this.payload) {
      return
    }
    const buttonBg = this.add.rectangle(270, 858, 340, 64, 0x6366f1)
    const buttonText = this.add
      .text(270, 858, this.payload.closeLabel, {
        fontFamily: FONT,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    buttonBg.setInteractive({ useHandCursor: true })
    buttonBg.on('pointerup', () => this.close())
    buttonText.setInteractive({ useHandCursor: true })
    buttonText.on('pointerup', () => this.close())
  }
}
