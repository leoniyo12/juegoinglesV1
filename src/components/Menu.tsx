import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getSeenWords } from '../game/progress'
import { MENU_MINIGAMES } from '../game/registry'
import { RUSH_MODE } from '../game/rush/mode'
import { getRushRecord } from '../game/rush/record'
import { resetAllProgress } from '../game/reset'
import { sfx, unlockSfx } from '../game/sfx'
import { unlockSpeech } from '../game/speech'
import type { MinigameMeta } from '../game/registry'

interface MenuProps {
  onStart: (minigame: MinigameMeta) => void
}

export function Menu({ onStart }: MenuProps) {
  const [confirmReset, setConfirmReset] = useState(false)
  const discovered = getSeenWords().length
  const record = getRushRecord()

  const handleConfirmReset = () => {
    sfx.click()
    resetAllProgress()
    window.location.reload()
  }

  const handleRush = () => {
    unlockSpeech()
    unlockSfx()
    sfx.whoosh()
    onStart(RUSH_MODE)
  }

  return (
    <div className="screen menu-screen">
      <header className="menu-hero">
        <span className="menu-badge">Aprende jugando</span>
        <h1 className="menu-title">Juega Inglés</h1>
        <p className="menu-subtitle">
          Minijuegos rápidos para hispanohablantes que quieren aprender inglés.
        </p>
      </header>

      <button type="button" className="rush-card" onClick={handleRush}>
        <span className="rush-card-glow" aria-hidden="true" />
        <span className="rush-card-emoji" aria-hidden="true">
          ⚡
        </span>
        <span className="rush-card-body">
          <span className="rush-card-title">
            Modo Rush
            <span className="rush-card-badge">NUEVO</span>
          </span>
          <span className="rush-card-desc">
            Los 7 minijuegos encadenados. 3 vidas y velocidad creciente.
          </span>
          <span className="rush-card-record">
            {record
              ? `🏆 Récord: ${record.score} pts · ${record.wins} rondas`
              : '🏆 Sin récord todavía'}
          </span>
        </span>
        <span className="rush-card-arrow" aria-hidden="true">
          ▶
        </span>
      </button>

      <section className="game-list" aria-label="Minijuegos">
        <h2 className="menu-section-title">Mini juegos</h2>
        {MENU_MINIGAMES.map((minigame) => (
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
        <div className="menu-progress">
          <span aria-hidden="true">📚</span> {discovered} palabras descubiertas
        </div>
        <button
          type="button"
          className="reset-progress-button"
          onClick={() => {
            sfx.click()
            setConfirmReset(true)
          }}
        >
          <span aria-hidden="true">♻️</span> Reiniciar progreso
        </button>
      </footer>

      {confirmReset &&
        createPortal(
          <div
            className="modal-backdrop"
          role="presentation"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="reset-title" className="modal-title">
              ¿Reiniciar todo el progreso?
            </h2>
            <p className="modal-text">
              Se borrarán las palabras vistas, el récord de Rush y el
              vocabulario inicial. No se puede deshacer.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="button ghost"
                onClick={() => {
                  sfx.click()
                  setConfirmReset(false)
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="button danger"
                onClick={handleConfirmReset}
              >
                Sí, reiniciar
              </button>
            </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
