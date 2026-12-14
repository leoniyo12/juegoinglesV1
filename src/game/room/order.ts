import { vocabularyByPack } from '../../data/vocabulary'
import { pickWeightedWord } from '../progress'
import type { VocabWord } from '../../types'

export const ROOM_OBJECT_IDS = [
  'book',
  'cup',
  'key',
  'clock',
  'camera',
  'plate',
  'spoon',
  'fork',
  'knife',
  'soap',
]

export interface RoomPreposition {
  id: 'in' | 'on' | 'under' | 'next to'
  english: string
  spanish: string
}

export const ROOM_PREPOSITIONS: RoomPreposition[] = [
  { id: 'in', english: 'in', spanish: 'dentro' },
  { id: 'on', english: 'on', spanish: 'sobre' },
  { id: 'under', english: 'under', spanish: 'debajo' },
  { id: 'next to', english: 'next to', spanish: 'al lado' },
]

export const roomObjects: VocabWord[] = vocabularyByPack.home.filter(
  (word) => ROOM_OBJECT_IDS.includes(word.id),
)

export const bedWord: VocabWord =
  vocabularyByPack.home.find((word) => word.id === 'bed') ??
  vocabularyByPack.home[0]

export interface RoomOrder {
  object: VocabWord
  preposition: RoomPreposition
  english: string
  targetWordIds: string[]
}

function randomPreposition(): RoomPreposition {
  return ROOM_PREPOSITIONS[Math.floor(Math.random() * ROOM_PREPOSITIONS.length)]
}

function build(object: VocabWord, preposition: RoomPreposition): RoomOrder {
  return {
    object,
    preposition,
    english: `Put the ${object.english} ${preposition.english} the ${bedWord.english}.`,
    targetWordIds: [object.id, bedWord.id],
  }
}

export function buildSoloRoomOrder(
  excludeId?: string,
  pool: VocabWord[] = roomObjects,
): RoomOrder {
  const safePool = pool.length > 0 ? pool : roomObjects
  const object = pickWeightedWord(safePool, excludeId) ?? safePool[0]
  return build(object, randomPreposition())
}

export function buildRushRoomOrder(words: VocabWord[]): RoomOrder {
  const object =
    words.find((word) => ROOM_OBJECT_IDS.includes(word.id)) ?? roomObjects[0]
  return build(object, randomPreposition())
}
