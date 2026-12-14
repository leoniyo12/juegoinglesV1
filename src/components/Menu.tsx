import { vocabularyCount } from '../data/vocabulary'
import { MINIGAMES } from '../game/registry'
import { sfx } from '../game/sfx'
import type { MinigameMeta } from '../game/registry'

interface MenuProps {
  onStart: (minigame: MinigameMeta) => void
}

export function Menu({ onStart }: MenuProps) {
  return (
    <div className="screen menu-screen">
      <header className="menu-hero">
        <span className="menu-badge">Aprende jugando</span>
        <h1 className="menu-title">Juega Inglés</h1>
        <p className="menu-subtitle">
          Minijuegos rápidos para hispanohablantes que quieren aprender inglés.
        </p>
      </header>

      <section className="game-list" aria-label="Minijuegos">
        {MINIGAMES.map((minigame) => (
          <button
            key={minigame.id}
            type="button"
            className="game-card"
            onClick={() => {
              sfx.whoosh()
              onStart(minigame)
            }}
          >
            <span className="game-card-emoji" aria-hidden="true">
              {minigame.emoji}
            </span>
            <span className="game-card-body">
              <span className="game-card-title">{minigame.title}</span>
              <span className="game-card-desc">{minigame.description}</span>
            </span>
            <span className="game-card-arrow" aria-hidden="true">
              ▶
            </span>
          </button>
        ))}
      </section>

      <footer className="menu-footer">
        <span aria-hidden="true">📚</span> {vocabularyCount} palabras listas para jugar
      </footer>
    </div>
  )
}
