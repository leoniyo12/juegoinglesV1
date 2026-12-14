import actions from './vocabulary/actions.json'
import animals from './vocabulary/animals.json'
import body from './vocabulary/body.json'
import clothing from './vocabulary/clothing.json'
import colors from './vocabulary/colors.json'
import food from './vocabulary/food.json'
import home from './vocabulary/home.json'
import legacy from './vocabulary/legacy.json'
import nature from './vocabulary/nature.json'
import type { VocabWord, VocabularyPack } from '../types'

type RawWord = Omit<VocabWord, 'pack'>

function withPack(words: RawWord[], pack: VocabularyPack): VocabWord[] {
  return words.map((word) => ({ ...word, pack }))
}

export const vocabularyByPack = {
  food: withPack(food as RawWord[], 'food'),
  animals: withPack(animals as RawWord[], 'animals'),
  home: withPack(home as RawWord[], 'home'),
  clothing: withPack(clothing as RawWord[], 'clothing'),
  colors: withPack(colors as RawWord[], 'colors'),
  nature: withPack(nature as RawWord[], 'nature'),
  body: withPack(body as RawWord[], 'body'),
  actions: withPack(actions as RawWord[], 'actions'),
  legacy: withPack(legacy as RawWord[], 'legacy'),
} satisfies Record<VocabularyPack, VocabWord[]>

export const vocabulary: VocabWord[] = [
  ...vocabularyByPack.food,
  ...vocabularyByPack.animals,
  ...vocabularyByPack.home,
  ...vocabularyByPack.clothing,
  ...vocabularyByPack.colors,
  ...vocabularyByPack.nature,
  ...vocabularyByPack.body,
  ...vocabularyByPack.actions,
  ...vocabularyByPack.legacy,
]

export const vocabularyCount = vocabulary.length

export const packLabels: Record<VocabularyPack, string> = {
  food: 'comida',
  animals: 'animales',
  home: 'casa',
  clothing: 'ropa',
  colors: 'colores',
  nature: 'naturaleza',
  body: 'cuerpo',
  actions: 'acciones',
  legacy: 'otros',
}
