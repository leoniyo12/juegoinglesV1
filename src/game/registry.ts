import * as Phaser from 'phaser'
import { vocabulary, vocabularyByPack } from '../data/vocabulary'
import { kitchenIngredients } from './kitchen/order'
import { hasSeenWord } from './progress'
import { selectRoundWords } from './rush/pool'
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
import {
  WHERE_MINIGAME_ID,
  WHERE_SCENE_KEY,
  WhereScene,
} from './scenes/WhereScene'
import {
  LUGGAGE_MINIGAME_ID,
  LUGGAGE_SCENE_KEY,
  LuggageScene,
} from './scenes/LuggageScene'
import {
  ROOM_MINIGAME_ID,
  ROOM_SCENE_KEY,
  RoomScene,
} from './scenes/RoomScene'
import {
  BODY_MINIGAME_ID,
  BODY_SCENE_KEY,
  BodyScene,
} from './scenes/BodyScene'
import {
  ACTION_MINIGAME_ID,
  ACTION_SCENE_KEY,
  ActionScene,
} from './scenes/ActionScene'
import { bedWord, roomObjects } from './room/order'
import type { RushMicroMeta } from './rush/types'
import type { VocabWord } from '../types'

export interface MinigameMeta {
  id: string
  sceneKey: string
  title: string
  description: string
  emoji: string
  sceneClass: typeof Phaser.Scene
  rush?: RushMicroMeta
  rushOnly?: boolean
}

const whereCandidates: VocabWord[] = vocabulary.filter(
  (word) =>
    word.pack === 'animals' ||
    word.pack === 'home' ||
    word.pack === 'nature',
)

function selectLuggageWords(): VocabWord[] {
  const clothing = selectRoundWords(vocabularyByPack.clothing, 2, 1)
  const newClothing = clothing.filter((word) => !hasSeenWord(word.id)).length
  const colors = selectRoundWords(
    vocabularyByPack.colors,
    2,
    Math.max(0, 2 - newClothing),
  )
  return [...clothing, ...colors]
}

function selectRoomWords(): VocabWord[] {
  const object = selectRoundWords(roomObjects, 1, 1)
  const words = [...object]
  if (!hasSeenWord(bedWord.id)) {
    words.push(bedWord)
  }
  return words
}

function selectBodyWords(): VocabWord[] {
  return selectRoundWords(vocabularyByPack.body, 1, 1)
}

function selectActionWords(): VocabWord[] {
  return selectRoundWords(vocabularyByPack.actions, 1, 1)
}

export const MINIGAMES: MinigameMeta[] = [
  {
    id: KITCHEN_MINIGAME_ID,
    sceneKey: KITCHEN_SCENE_KEY,
    title: 'Cocina exprés',
    description: 'Escucha el pedido en inglés y arrastra los ingredientes al plato.',
    emoji: '🍳',
    sceneClass: KitchenScene,
    rush: {
      instruction: '¡Cocina!',
      selectWords: () => selectRoundWords(kitchenIngredients, 4),
    },
  },
  {
    id: SHOOTER_MINIGAME_ID,
    sceneKey: SHOOTER_SCENE_KEY,
    title: 'Shooter de palabras',
    description: 'Escucha la palabra y toca el emoji correcto. Combos y velocidad creciente.',
    emoji: '🎯',
    sceneClass: ShooterScene,
    rush: {
      instruction: '¡Dispara!',
      selectWords: () => selectRoundWords(kitchenIngredients, 4),
    },
  },
  {
    id: WHERE_MINIGAME_ID,
    sceneKey: WHERE_SCENE_KEY,
    title: '¿Dónde va?',
    description: 'Arrastra el emoji a animals, home o nature.',
    emoji: '🧭',
    sceneClass: WhereScene,
    rush: {
      instruction: '¡Clasifica!',
      selectWords: () => selectRoundWords(whereCandidates, 1),
    },
  },
  {
    id: LUGGAGE_MINIGAME_ID,
    sceneKey: LUGGAGE_SCENE_KEY,
    title: 'Haz la maleta',
    description: 'Escucha el pedido y arrastra la ropa a la maleta.',
    emoji: '🧳',
    sceneClass: LuggageScene,
    rush: {
      instruction: '¡Empaca!',
      selectWords: selectLuggageWords,
    },
  },
  {
    id: ROOM_MINIGAME_ID,
    sceneKey: ROOM_SCENE_KEY,
    title: 'Ordena el cuarto',
    description: 'Escucha la preposición y coloca el objeto junto a la cama.',
    emoji: '🛏️',
    sceneClass: RoomScene,
    rush: {
      instruction: '¡Ordena!',
      selectWords: selectRoomWords,
    },
  },
  {
    id: BODY_MINIGAME_ID,
    sceneKey: BODY_SCENE_KEY,
    title: 'Doctor exprés',
    description: 'El paciente dice qué le duele. Toca esa parte del cuerpo.',
    emoji: '🩺',
    sceneClass: BodyScene,
    rush: {
      instruction: '¡Cura!',
      selectWords: selectBodyWords,
    },
  },
  {
    id: ACTION_MINIGAME_ID,
    sceneKey: ACTION_SCENE_KEY,
    title: '¡Haz esto!',
    description: 'Escucha el verbo y haz el gesto sobre el objeto.',
    emoji: '🎮',
    sceneClass: ActionScene,
    rush: {
      instruction: '¡Muévete!',
      selectWords: selectActionWords,
    },
  },
]

export const MENU_MINIGAMES = MINIGAMES.filter((game) => !game.rushOnly)

export const RUSH_MICROGAMES = MINIGAMES.filter((game) => Boolean(game.rush))
