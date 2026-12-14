import * as Phaser from 'phaser'

export const GameEvent = {
  Complete: 'minigame:complete',
  Exit: 'minigame:exit',
  MicroStarted: 'rush:micro-started',
  MicroResult: 'rush:micro-result',
} as const

export const gameEvents = new Phaser.Events.EventEmitter()
