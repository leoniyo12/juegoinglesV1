import { sfx } from '../game/sfx'
import type { MinigameMeta } from '../game/registry'
import type { GameResult } from '../types'

function getResultTitle(result: GameResult): string {
  if (result.total <= 0) {
    return 'Ronda completada'
  }
  const accuracy = Math.round((result.correct / result.total) * 100)
  if (accuracy >= 90) {
    return '¡Excelente!'
  }
  if (accuracy >= 70) {
    return '¡Muy bien!'
  }
  if (accuracy >= 40) {
    return '¡Buen intento!'
  }
  return '¡A seguir practicando!'
}

interface ResultsProps {
  minigame: MinigameMeta
  result: GameResult
  nextMinigame: MinigameMeta | null
  onReplay: () => void
  onNext: () => void
  onMenu: () => void
}

export function Results({
  minigame,
  result,
  nextMinigame,
  onReplay,
  onNext,
  onMenu,
}: ResultsProps) {
  const hasScore = result.total > 0
  const accuracy = hasScore
    ? Math.round((result.correct / result.total) * 100)
    : null
  const review = result.review ?? []

  const handleReplay = () => {
    sfx.click()
    onReplay()
  }

  const handleNext = () => {
    sfx.whoosh()
    onNext()
  }

  const handleMenu = () => {
    sfx.click()
    onMenu()
  }

  return (
    <div className="screen results-screen">
      <div className="results-card">
        <div className="results-emoji" aria-hidden="true">
          {minigame.emoji}
        </div>
        <h2 className="results-title">{getResultTitle(result)}</h2>
        <p className="results-subtitle">
          {result.message ?? `Terminaste ${minigame.title}.`}
        </p>

        {hasScore ? (
          <div className="results-stats">
            <div className="stat">
              <span className="stat-value">
                {result.correct}/{result.total}
              </span>
              <span className="stat-label">Aciertos</span>
            </div>
            <div className="stat">
              <span className="stat-value">{accuracy}%</span>
              <span className="stat-label">Precisión</span>
            </div>
            <div className="stat">
              <span className="stat-value">{result.score}</span>
              <span className="stat-label">Puntos</span>
            </div>
          </div>
        ) : (
          <p className="results-empty">
            Aún no hay puntuación: este minijuego es de prueba.
          </p>
        )}

        {typeof result.bestScore === 'number' && (
          <div
            className={
              result.newRecord ? 'rush-record is-new' : 'rush-record'
            }
          >
            <span className="rush-record-label">
              {result.newRecord ? '🏆 ¡Nuevo récord!' : '🏆 Récord del Rush'}
            </span>
            <span className="rush-record-value">{result.bestScore} pts</span>
          </div>
        )}

        {hasScore && review.length > 0 && (
          <div className="review">
            <h3 className="review-title">📚 Palabras a repasar</h3>
            <ul className="review-list">
              {review.map((word) => (
                <li key={word.id} className="review-item">
                  {word.color ? (
                    <span
                      className="review-swatch"
                      style={{ backgroundColor: word.color }}
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="review-emoji" aria-hidden="true">
                      {word.emoji}
                    </span>
                  )}
                  <span className="review-text">
                    <span className="review-english">{word.english}</span>
                    <span className="review-spanish">{word.spanish}</span>
                  </span>
                  <span className="review-count">
                    {word.errors} {word.errors === 1 ? 'fallo' : 'fallos'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {hasScore && review.length === 0 && (
          <p className="review-clean">🎉 Sin palabras pendientes en esta ronda.</p>
        )}

        <div className="results-actions">
          {nextMinigame && (
            <button type="button" className="button primary" onClick={handleNext}>
              Siguiente: {nextMinigame.emoji} {nextMinigame.title}
            </button>
          )}
          <button
            type="button"
            className={nextMinigame ? 'button ghost' : 'button primary'}
            onClick={handleReplay}
          >
            Jugar otra vez
          </button>
          <button type="button" className="button ghost" onClick={handleMenu}>
            Volver al menú
          </button>
        </div>
      </div>
    </div>
  )
}
