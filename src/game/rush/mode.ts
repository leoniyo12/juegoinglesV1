import { RUSH_SCENE_KEY, RushScene } from '../scenes/RushScene'
import type { MinigameMeta } from '../registry'

export const RUSH_MINIGAME_ID = 'rush'

export const RUSH_MODE: MinigameMeta = {
  id: RUSH_MINIGAME_ID,
  sceneKey: RUSH_SCENE_KEY,
  title: 'Modo Rush',
  description: 'Cocina y shooter encadenados. 3 vidas y velocidad creciente.',
  emoji: '⚡',
  sceneClass: RushScene,
}
