import * as Phaser from 'phaser'
import {
  KITCHEN_MINIGAME_ID,
  KITCHEN_SCENE_KEY,
  KitchenScene,
} from './scenes/KitchenScene'
import {
  SHOOTER_MINIGAME_ID,
  SHOOTER_SCENE_KEY,
  ShooterScene,
} from './scenes/ShooterScene'
import type { RushMicroMeta } from './rush/types'

export interface MinigameMeta {
  id: string
  sceneKey: string
  title: string
  description: string
  emoji: string
  sceneClass: typeof Phaser.Scene
  rush?: RushMicroMeta
}

export const MINIGAMES: MinigameMeta[] = [
  {
    id: KITCHEN_MINIGAME_ID,
    sceneKey: KITCHEN_SCENE_KEY,
    title: 'Cocina exprés',
    description: 'Escucha el pedido en inglés y arrastra los ingredientes al plato.',
    emoji: '🍳',
    sceneClass: KitchenScene,
    rush: { instruction: '¡Cocina!' },
  },
  {
    id: SHOOTER_MINIGAME_ID,
    sceneKey: SHOOTER_SCENE_KEY,
    title: 'Shooter de palabras',
    description: 'Escucha la palabra y toca el emoji correcto. Combos y velocidad creciente.',
    emoji: '🎯',
    sceneClass: ShooterScene,
    rush: { instruction: '¡Dispara!' },
  },
]
