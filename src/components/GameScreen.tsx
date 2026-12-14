import { PhaserGame } from './PhaserGame'
import { sfx } from '../game/sfx'
import { GameEvent, gameEvents } from '../game/events'
import type { MinigameMeta } from '../game/registry'
import type { GameResult } from '../types'

interface GameScreenProps {
  minigame: MinigameMeta
  onExit: () => void
  onComplete: (result: GameResult) => void
}

export function GameScreen({ minigame, onExit, onComplete }: GameScreenProps) {
  return (
    <div className="screen game-screen">
      <header className="topbar">
        <button
          type="button"
          className="icon-button"
          onClick={() => {
            sfx.click()
            onExit()
          }}
          aria-label="Volver al menú"
        >
          ←
        </button>
        <div className="topbar-title">
          <span aria-hidden="true">{minigame.emoji}</span>
          {minigame.title}
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => {
            sfx.click()
            gameEvents.emit(GameEvent.OpenVocab)
          }}
          aria-label="Abrir vocabulario"
          title="Vocabulario"
        >
          ?
        </button>
      </header>

      <div className="game-stage">
        <PhaserGame
          sceneKey={minigame.sceneKey}
          onComplete={onComplete}
          onExit={onExit}
        />
      </div>
    </div>
  )
}
