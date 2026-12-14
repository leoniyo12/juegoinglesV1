import { vocabularyByPack } from '../../data/vocabulary'
import { pickWeightedMany } from '../progress'
import type { VocabWord } from '../../types'

export interface LuggageCard {
  clothing: VocabWord
  color: VocabWord
}

export interface LuggageItem extends LuggageCard {
  quantity: number
}

export interface LuggageOrder {
  items: LuggageItem[]
  cards: LuggageCard[]
  english: string
  targetWordIds: string[]
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three']
const IRREGULAR_PLURALS: Record<string, string> = {
  scarf: 'scarves',
  dress: 'dresses',
}

function numberWord(value: number): string {
  return NUMBER_WORDS[value] ?? String(value)
}

function pluralClothing(word: VocabWord): string {
  const irregular = IRREGULAR_PLURALS[word.english]
  if (irregular) {
    return irregular
  }
  if (/[^aeiou]y$/i.test(word.english)) {
    return `${word.english.slice(0, -1)}ies`
  }
  if (/(s|x|z|ch|sh)$/i.test(word.english)) {
    return `${word.english}es`
  }
  return `${word.english}s`
}

function pairNoun(word: VocabWord): string {
  if (word.id === 'pants') {
    return word.english
  }
  return pluralClothing(word)
}

function formatItem(item: LuggageItem): string {
  const color = item.color.english
  if (item.clothing.pair) {
    const pair =
      item.quantity === 1
        ? `a ${color} pair of`
        : `${numberWord(item.quantity)} ${color} pairs of`
    return `${pair} ${pairNoun(item.clothing)}`
  }
  const noun =
    item.quantity === 1 ? item.clothing.english : pluralClothing(item.clothing)
  return `${numberWord(item.quantity)} ${color} ${noun}`
}

function formatOrder(items: LuggageItem[]): string {
  const parts = items.map(formatItem)
  const sentence =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const temp = copy[index]
    copy[index] = copy[swapIndex]
    copy[swapIndex] = temp
  }
  return copy
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function cardsFor(clothing: VocabWord[], colors: VocabWord[]): LuggageCard[] {
  return clothing.flatMap((item) =>
    colors.map((color) => ({ clothing: item, color })),
  )
}

function targetItems(cards: LuggageCard[]): LuggageItem[] {
  const targets = shuffle(cards).slice(0, Math.min(cards.length, randomInt(1, 2)))
  const items: LuggageItem[] = targets.map((card) => ({ ...card, quantity: 1 }))
  let remaining = 3 - items.length
  while (remaining > 0) {
    const item = items[Math.floor(Math.random() * items.length)]
    item.quantity += 1
    remaining -= 1
  }
  return items
}

function targetWordIds(items: LuggageItem[]): string[] {
  const ids = new Set<string>()
  items.forEach((item) => {
    ids.add(item.clothing.id)
    ids.add(item.color.id)
  })
  return [...ids]
}

export function buildSoloLuggageOrder(
  clothingPool: VocabWord[] = vocabularyByPack.clothing,
  colorPool: VocabWord[] = vocabularyByPack.colors,
): LuggageOrder {
  const safeClothingPool = clothingPool.length > 0 ? clothingPool : vocabularyByPack.clothing
  const safeColorPool = colorPool.length > 0 ? colorPool : vocabularyByPack.colors
  const clothing = pickWeightedMany(
    safeClothingPool,
    randomInt(1, 2),
  )
  const colors = pickWeightedMany(safeColorPool, randomInt(1, 2))
  const cards = cardsFor(clothing, colors)
  const items = targetItems(cards)
  return {
    items,
    cards,
    english: formatOrder(items),
    targetWordIds: targetWordIds(items),
  }
}

export function buildRushLuggageOrder(words: VocabWord[]): LuggageOrder {
  const clothing = words.filter((word) => word.pack === 'clothing')
  const colors = words.filter((word) => word.pack === 'colors')
  const safeClothing =
    clothing.length > 0 ? clothing : [vocabularyByPack.clothing[0]]
  const safeColors = colors.length > 0 ? colors : [vocabularyByPack.colors[0]]
  const cards = cardsFor(safeClothing, safeColors)
  const items = targetItems(cards)
  return {
    items,
    cards,
    english: formatOrder(items),
    targetWordIds: targetWordIds(items),
  }
}
