import * as Phaser from 'phaser'
import { EMPTY_MINIGAME_ID, EMPTY_SCENE_KEY, EmptyScene } from './scenes/EmptyScene'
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

export interface MinigameMeta {
  id: string
  sceneKey: string
  title: string
  description: string
  emoji: string
  sceneClass: typeof Phaser.Scene
}

export const MINIGAMES: MinigameMeta[] = [
  {
    id: KITCHEN_MINIGAME_ID,
    sceneKey: KITCHEN_SCENE_KEY,
    title: 'Cocina exprés',
    description: 'Escucha el pedido en inglés y arrastra los ingredientes al plato.',
    emoji: '🍳',
    sceneClass: KitchenScene,
  },
  {
    id: SHOOTER_MINIGAME_ID,
    sceneKey: SHOOTER_SCENE_KEY,
    title: 'Shooter de palabras',
    description: 'Escucha la palabra y toca el emoji correcto. Combos y velocidad creciente.',
    emoji: '🎯',
    sceneClass: ShooterScene,
  },
  {
    id: EMPTY_MINIGAME_ID,
    sceneKey: EMPTY_SCENE_KEY,
    title: 'Escena vacía',
    description: 'Un lienzo de prueba listo para tu próximo minijuego.',
    emoji: '🧪',
    sceneClass: EmptyScene,
  },
]
