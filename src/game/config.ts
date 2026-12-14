import * as Phaser from 'phaser'
import { MINIGAMES } from './registry'
import { BootScene, INITIAL_SCENE_REGISTRY_KEY } from './scenes/BootScene'
import { RushScene } from './scenes/RushScene'
import { TutorScene } from './tutor/TutorScene'

export const GAME_WIDTH = 540
export const GAME_HEIGHT = 960

export function createGameConfig(
  parent: HTMLElement,
  initialSceneKey: string,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#0b1220',
    input: {
      activePointers: 3,
      touch: { capture: true },
    },
    callbacks: {
      preBoot: (game) => {
        game.registry.set(INITIAL_SCENE_REGISTRY_KEY, initialSceneKey)
      },
    },
    scale: {
      mode: Phaser.Scale.ScaleModes.FIT,
      autoCenter: Phaser.Scale.Center.CENTER_BOTH,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
    },
    scene: [
      BootScene,
      RushScene,
      TutorScene,
      ...MINIGAMES.map((minigame) => minigame.sceneClass),
    ],
  }
}
