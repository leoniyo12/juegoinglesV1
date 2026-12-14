import rawVocabulary from './vocabulary.json'
import type { VocabWord } from '../types'

export const vocabulary = rawVocabulary.words as VocabWord[]

export const vocabularyCount = vocabulary.length
