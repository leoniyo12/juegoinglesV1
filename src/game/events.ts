import * as Phaser from 'phaser'

export const GameEvent = {
  Complete: 'minigame:complete',
  Exit: 'minigame:exit',
  MicroStarted: 'rush:micro-started',
  MicroResult: 'rush:micro-result',
  OpenVocab: 'tutor:open-vocab',
  TutorClosed: 'tutor:closed',
  RushPause: 'rush:pause-clock',
  RushResume: 'rush:resume-clock',
} as const

export const gameEvents = new Phaser.Events.EventEmitter()
