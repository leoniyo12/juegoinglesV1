import { vocabularyByPack } from '../../data/vocabulary'
import { kitchenIngredients } from '../kitchen/order'
import { bedWord, roomObjects } from '../room/order'
import type { VocabWord } from '../../types'

export interface TutorExample {
  english: string
  spanish: string
}

export interface TutorGameConfig {
  gameId: string
  title: string
  emoji: string
  starterIds: string[]
  pool: VocabWord[]
  example: TutorExample
}

const wherePool: VocabWord[] = [
  ...vocabularyByPack.animals,
  ...vocabularyByPack.home,
  ...vocabularyByPack.nature,
]

const luggagePool: VocabWord[] = [
  ...vocabularyByPack.clothing,
  ...vocabularyByPack.colors,
]

const roomPool: VocabWord[] = [...roomObjects, bedWord]

const CONFIGS: Record<string, TutorGameConfig> = {
  kitchen: {
    gameId: 'kitchen',
    title: 'Cocina exprés',
    emoji: '🍳',
    starterIds: [
      'apple',
      'banana',
      'bread',
      'egg',
      'tomato',
      'carrot',
      'potato',
      'milk',
    ],
    pool: kitchenIngredients,
    example: {
      english: 'Two apples and one egg',
      spanish: 'Dos manzanas y un huevo',
    },
  },
  shooter: {
    gameId: 'shooter',
    title: 'Shooter de palabras',
    emoji: '🎯',
    starterIds: [
      'apple',
      'banana',
      'bread',
      'egg',
      'tomato',
      'carrot',
      'potato',
      'milk',
    ],
    pool: kitchenIngredients,
    example: { english: 'apple', spanish: 'manzana' },
  },
  where: {
    gameId: 'where',
    title: '¿Dónde va?',
    emoji: '🧭',
    starterIds: ['dog', 'cat', 'rabbit', 'fish', 'house', 'chair', 'tree', 'sun'],
    pool: wherePool,
    example: { english: 'dog → animals', spanish: 'perro → animales' },
  },
  luggage: {
    gameId: 'luggage',
    title: 'Haz la maleta',
    emoji: '🧳',
    starterIds: [
      'shirt',
      'hat',
      'pants',
      'dress',
      'shoe',
      'sock',
      'color-red',
      'color-blue',
    ],
    pool: luggagePool,
    example: {
      english: 'A red pair of shoes and one hat',
      spanish: 'Un par de zapatos rojos y un sombrero',
    },
  },
  room: {
    gameId: 'room',
    title: 'Ordena el cuarto',
    emoji: '🛏️',
    starterIds: [
      'book',
      'cup',
      'key',
      'clock',
      'camera',
      'plate',
      'spoon',
      'bed',
    ],
    pool: roomPool,
    example: {
      english: 'Put the book under the bed.',
      spanish: 'Pon el libro debajo de la cama.',
    },
  },
  body: {
    gameId: 'body',
    title: 'Doctor exprés',
    emoji: '🩺',
    starterIds: [
      'head',
      'eye',
      'ear',
      'mouth',
      'arm',
      'hand',
      'stomach',
      'leg',
    ],
    pool: vocabularyByPack.body,
    example: { english: 'My arm hurts.', spanish: 'Me duele el brazo.' },
  },
  action: {
    gameId: 'action',
    title: '¡Haz esto!',
    emoji: '🎮',
    starterIds: [
      'tap',
      'push',
      'pull',
      'swipe',
      'hold',
      'shake',
      'spin',
    ],
    pool: vocabularyByPack.actions,
    example: { english: 'Push', spanish: 'Empuja' },
  },
}

export function getTutorConfig(gameId: string): TutorGameConfig | null {
  return CONFIGS[gameId] ?? null
}
