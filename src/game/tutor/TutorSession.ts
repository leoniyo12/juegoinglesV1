import type * as Phaser from 'phaser'
import { GameEvent, gameEvents } from '../events'
import { hasSeenWord, markWordSeen } from '../progress'
import { getTutorConfig } from './config'
import { TUTOR_SCENE_KEY } from './TutorScene'
import type { TutorGameConfig } from './config'
import type { TutorPayload } from './TutorScene'
import type { VocabWord } from '../../types'

const INTRODUCE_AFTER_ROUNDS = 2

export class TutorSession {
  private scene: Phaser.Scene
  private config: TutorGameConfig
  private introduced: Set<string>
  private roundsSinceIntro = 0
  private pending: { requestId: number; run: () => void } | null = null
  private requestSeq = 0

  constructor(scene: Phaser.Scene, gameId: string) {
    const config = getTutorConfig(gameId)
    if (!config) {
      throw new Error(`No tutor config for ${gameId}`)
    }
    this.scene = scene
    this.config = config
    this.introduced = new Set(config.starterIds)

    gameEvents.on(GameEvent.OpenVocab, this.handleOpenVocab, this)
    gameEvents.on(GameEvent.TutorClosed, this.handleClosed, this)
    let cleaned = false
    const cleanup = () => {
      if (cleaned) {
        return
      }
      cleaned = true
      gameEvents.off(GameEvent.OpenVocab, this.handleOpenVocab, this)
      gameEvents.off(GameEvent.TutorClosed, this.handleClosed, this)
    }
    scene.events.once('shutdown', cleanup)
    scene.events.once('destroy', cleanup)
  }

  pool<T extends VocabWord>(words: T[]): T[] {
    return words.filter((word) => this.introduced.has(word.id))
  }

  initSolo() {
    this.introduced = new Set(this.config.starterIds)
    const starters = this.starterWords()
    const key = `juegoingles:vocab:${this.config.gameId}`
    let shown = false
    try {
      shown = localStorage.getItem(key) === '1'
    } catch {
      shown = false
    }
    if (shown) {
      return
    }
    try {
      localStorage.setItem(key, '1')
    } catch {
      return
    }
    starters.forEach((word) => markWordSeen(word.id))
    this.launch({
      title: `Vocabulario · ${this.config.title}`,
      subtitle: 'Aprende estas palabras antes de jugar',
      words: starters,
      example: this.config.example,
      closeLabel: '¡Entendido!',
    })
  }

  prepareSoloRound(start: () => void) {
    if (this.roundsSinceIntro >= INTRODUCE_AFTER_ROUNDS) {
      const next = this.config.pool
        .filter((word) => !this.introduced.has(word.id))
        .slice(0, 2)
      if (next.length > 0) {
        next.forEach((word) => {
          this.introduced.add(word.id)
          markWordSeen(word.id)
        })
        this.roundsSinceIntro = 0
        const requestId = ++this.requestSeq
        this.pending = { requestId, run: start }
        this.launch({
          title: 'Palabras nuevas',
          subtitle: 'Las verás en la próxima ronda',
          words: next,
          example: this.config.example,
          closeLabel: '¡Entendido!',
          requestId,
        })
        return
      }
    }
    start()
  }

  notifyRoundCompleted() {
    this.roundsSinceIntro += 1
  }

  openVocabulary() {
    const plugin = this.scene.scene as unknown as
      | { manager?: unknown; isActive?: (key: string) => boolean }
      | null
    if (!plugin || !plugin.manager || !plugin.isActive) {
      return
    }
    if (plugin.isActive(TUTOR_SCENE_KEY)) {
      return
    }
    const known = this.config.pool.filter(
      (word) => this.introduced.has(word.id) || hasSeenWord(word.id),
    )
    const words = known.length > 0 ? known : this.starterWords()
    this.launch({
      title: `Vocabulario · ${this.config.title}`,
      subtitle: 'Toca 🔊 para escuchar',
      words,
      example: this.config.example,
      closeLabel: 'Cerrar',
    })
  }

  private handleOpenVocab() {
    this.openVocabulary()
  }

  private handleClosed(payload: { requestId?: number | null } | undefined) {
    if (!this.pending) {
      return
    }
    if (payload?.requestId !== this.pending.requestId) {
      return
    }
    const run = this.pending.run
    this.pending = null
    this.roundsSinceIntro = 0
    run()
  }

  private starterWords(): VocabWord[] {
    return this.config.starterIds
      .map((id) => this.config.pool.find((word) => word.id === id))
      .filter((word): word is VocabWord => Boolean(word))
  }

  private launch(payload: TutorPayload) {
    const plugin = this.scene.scene as unknown as
      | {
          manager?: unknown
          launch?: (key: string, data: TutorPayload) => void
          bringToTop?: (key: string) => void
        }
      | null
    if (!plugin || !plugin.manager || !plugin.launch || !plugin.bringToTop) {
      return
    }
    plugin.launch(TUTOR_SCENE_KEY, payload)
    plugin.bringToTop(TUTOR_SCENE_KEY)
  }
}
