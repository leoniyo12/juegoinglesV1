import { useCallback, useState } from 'react'
import { GameScreen } from './components/GameScreen'
import { Menu } from './components/Menu'
import { Results } from './components/Results'
import { MENU_MINIGAMES } from './game/registry'
import type { MinigameMeta } from './game/registry'
import type { GameResult } from './types'
import './App.css'

type Screen = 'menu' | 'game' | 'results'

function App() {
  const [screen, setScreen] = useState<Screen>('menu')
  const [minigame, setMinigame] = useState<MinigameMeta | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [runId, setRunId] = useState(0)

  const handleStart = useCallback((next: MinigameMeta) => {
    setMinigame(next)
    setResult(null)
    setRunId((value) => value + 1)
    setScreen('game')
  }, [])

  const handleComplete = useCallback((nextResult: GameResult) => {
    setResult(nextResult)
    setScreen('results')
  }, [])

  const handleExit = useCallback(() => {
    setMinigame(null)
    setResult(null)
    setScreen('menu')
  }, [])

  const handleReplay = useCallback(() => {
    setResult(null)
    setRunId((value) => value + 1)
    setScreen('game')
  }, [])

  const currentIndex = minigame
    ? MENU_MINIGAMES.findIndex((entry) => entry.id === minigame.id)
    : -1
  const nextMinigame =
    MENU_MINIGAMES.length > 0
      ? MENU_MINIGAMES[(currentIndex + 1) % MENU_MINIGAMES.length]
      : null

  const handleNext = useCallback(() => {
    if (nextMinigame) {
      handleStart(nextMinigame)
    }
  }, [nextMinigame, handleStart])

  return (
    <main className="app">
      {screen === 'menu' && <Menu onStart={handleStart} />}

      {screen === 'game' && minigame && (
        <GameScreen
          key={runId}
          minigame={minigame}
          onExit={handleExit}
          onComplete={handleComplete}
        />
      )}

      {screen === 'results' && minigame && result && (
        <Results
          minigame={minigame}
          result={result}
          nextMinigame={nextMinigame}
          onReplay={handleReplay}
          onNext={handleNext}
          onMenu={handleExit}
        />
      )}
    </main>
  )
}

export default App
