import { useEffect, useRef } from 'react'
import * as Phaser from 'phaser'
import { createGameConfig } from '../game/config'
import { GameEvent, gameEvents } from '../game/events'
import type { GameResult } from '../types'

interface PhaserGameProps {
  sceneKey: string
  onComplete: (result: GameResult) => void
  onExit: () => void
}

export function PhaserGame({ sceneKey, onComplete, onExit }: PhaserGameProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const onCompleteRef = useRef(onComplete)
  const onExitRef = useRef(onExit)

  useEffect(() => {
    onCompleteRef.current = onComplete
    onExitRef.current = onExit
  }, [onComplete, onExit])

  useEffect(() => {
    const host = hostRef.current
    if (!host) {
      return
    }

    const game = new Phaser.Game(createGameConfig(host, sceneKey))

    const handleComplete = (result: GameResult) => {
      onCompleteRef.current(result)
    }
    const handleExit = () => {
      onExitRef.current()
    }

    gameEvents.on(GameEvent.Complete, handleComplete)
    gameEvents.on(GameEvent.Exit, handleExit)

    return () => {
      gameEvents.off(GameEvent.Complete, handleComplete)
      gameEvents.off(GameEvent.Exit, handleExit)
      game.destroy(true)
    }
  }, [sceneKey])

  return <div ref={hostRef} className="phaser-host" />
}
