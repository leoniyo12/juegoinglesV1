import * as Phaser from 'phaser'

export const GameEvent = {
  Complete: 'minigame:complete',
  Exit: 'minigame:exit',
} as const

export const gameEvents = new Phaser.Events.EventEmitter()
