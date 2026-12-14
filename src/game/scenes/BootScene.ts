import * as Phaser from 'phaser'

export const BOOT_SCENE_KEY = 'BootScene'
export const INITIAL_SCENE_REGISTRY_KEY = 'initialSceneKey'

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: BOOT_SCENE_KEY })
  }

  create() {
    const initialSceneKey = this.registry.get(
      INITIAL_SCENE_REGISTRY_KEY,
    ) as string | undefined

    if (initialSceneKey) {
      this.scene.start(initialSceneKey)
    }
  }
}
