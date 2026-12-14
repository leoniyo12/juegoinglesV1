import { vocabulary } from '../../data/vocabulary'
import { pickWeightedMany } from '../progress'
import type { VocabWord } from '../../types'

const INGREDIENT_IDS = [
  'apple',
  'banana',
  'egg',
  'tomato',
  'carrot',
  'potato',
  'strawberry',
  'grape',
  'lemon',
  'mushroom',
  'cookie',
  'onion',
  'pepper',
]

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four']

export interface OrderItem {
  word: VocabWord
  quantity: number
}

export interface KitchenOrder {
  items: OrderItem[]
  english: string
}

export const kitchenIngredients: VocabWord[] = INGREDIENT_IDS.map((id) =>
  vocabulary.find((word) => word.id === id),
).filter((word): word is VocabWord => Boolean(word))

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function numberWord(value: number): string {
  return NUMBER_WORDS[value] ?? String(value)
}

function pluralize(word: string): string {
  if (/[^aeiou]y$/i.test(word)) {
    return `${word.slice(0, -1)}ies`
  }
  if (/(s|x|z|ch|sh|o)$/i.test(word)) {
    return `${word}es`
  }
  return `${word}s`
}

function formatOrder(items: OrderItem[]): string {
  const parts = items.map(({ word, quantity }) => {
    const noun = quantity === 1 ? word.english : pluralize(word.english)
    return `${numberWord(quantity)} ${noun}`
  })

  const sentence =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`

  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

export function buildOrder(round: number): KitchenOrder {
  const distinctCount = round <= 1 ? 1 : round <= 3 ? 2 : randomInt(2, 3)
  const chosen = pickWeightedMany(kitchenIngredients, distinctCount)

  const items: OrderItem[] = chosen.map((word) => {
    const maxQuantity = distinctCount === 2 ? 3 : 2
    return { word, quantity: randomInt(1, maxQuantity) }
  })

  return { items, english: formatOrder(items) }
}

export function buildRushOrder(words: VocabWord[]): KitchenOrder {
  const distinctCount = words.length >= 2 && Math.random() < 0.5 ? 2 : 1
  const chosen = pickWeightedMany(words, distinctCount)
  const items: OrderItem[] = chosen.map((word) => ({ word, quantity: 1 }))

  if (items.length === 0) {
    return { items, english: '' }
  }

  let remaining = 3 - items.length
  while (remaining > 0) {
    const item = items[Math.floor(Math.random() * items.length)]
    item.quantity += 1
    remaining -= 1
  }

  return { items, english: formatOrder(items) }
}
