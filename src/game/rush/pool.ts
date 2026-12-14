import { hasSeenWord, pickWeightedMany } from '../progress'
import type { VocabWord } from '../../types'

const MAX_NEW_WORDS = 2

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

export function selectRoundWords(
  candidates: VocabWord[],
  desiredCount: number,
  maxNew = MAX_NEW_WORDS,
): VocabWord[] {
  if (desiredCount <= 0) {
    return []
  }

  const byId = new Map<string, VocabWord>()
  candidates.forEach((word) => byId.set(word.id, word))
  const unique = [...byId.values()]
  const unseen = unique.filter((word) => !hasSeenWord(word.id))
  const seen = unique.filter((word) => hasSeenWord(word.id))

  const newCount = Math.min(maxNew, desiredCount, unseen.length)
  const chosen = shuffle(unseen).slice(0, newCount)
  const remaining = desiredCount - chosen.length

  if (remaining > 0) {
    chosen.push(...pickWeightedMany(seen, remaining))
  }

  return shuffle(chosen)
}
