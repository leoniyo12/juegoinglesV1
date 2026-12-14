import { kitchenIngredients } from '../kitchen/order'
import { getSeenWords, hasSeenWord } from '../progress'
import type { VocabWord } from '../../types'

const MIN_RUSH_WORDS = 4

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

export function buildRushWordPool(): VocabWord[] {
  const foodIds = new Set(kitchenIngredients.map((word) => word.id))
  const seenFood = getSeenWords().filter((word) => foodIds.has(word.id))

  if (seenFood.length >= MIN_RUSH_WORDS) {
    return seenFood
  }

  const unseenFood = kitchenIngredients.filter(
    (word) => !hasSeenWord(word.id),
  )
  const needed = MIN_RUSH_WORDS - seenFood.length
  return [...seenFood, ...shuffle(unseenFood).slice(0, needed)]
}
