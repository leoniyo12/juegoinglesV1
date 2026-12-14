import type { KitchenOrder } from '../kitchen/order'
import type { LuggageOrder } from '../luggage/order'
import type { RoomOrder } from '../room/order'
import type { VocabWord, WherePack } from '../../types'

const NUMBERS = ['cero', 'un', 'dos', 'tres', 'cuatro']

const CLOTHING_GENDER: Record<string, 'm' | 'f'> = {
  shirt: 'f',
  't-shirt': 'f',
  hat: 'm',
  cap: 'f',
  pants: 'm',
  dress: 'm',
  skirt: 'f',
  sock: 'f',
  shoe: 'm',
  jacket: 'f',
  coat: 'm',
  scarf: 'f',
  glove: 'm',
  belt: 'm',
  tie: 'f',
  sweater: 'm',
}

const COLOR_FEM: Record<string, string> = {
  'color-red': 'roja',
  'color-yellow': 'amarilla',
  'color-purple': 'morada',
  'color-black': 'negra',
  'color-white': 'blanca',
  'color-gold': 'dorada',
  'color-silver': 'plateada',
}

const OBJECT_GENDER: Record<string, 'm' | 'f'> = {
  book: 'm',
  cup: 'm',
  key: 'f',
  clock: 'm',
  camera: 'f',
  plate: 'm',
  spoon: 'f',
  fork: 'm',
  knife: 'm',
  soap: 'm',
}

const BODY_GENDER: Record<string, 'm' | 'f'> = {
  head: 'f',
  eye: 'm',
  ear: 'f',
  mouth: 'f',
  arm: 'm',
  hand: 'f',
  stomach: 'm',
  leg: 'f',
  knee: 'f',
  foot: 'm',
}

const PREP_ES: Record<string, string> = {
  in: 'dentro de',
  on: 'sobre',
  under: 'debajo de',
  'next to': 'al lado de',
}

const PACK_ES: Record<WherePack, string> = {
  animals: 'animales',
  home: 'casa',
  nature: 'naturaleza',
}

export const ACTION_SPANISH: Record<string, string> = {
  tap: 'Toca el objeto',
  push: 'Empuja hacia arriba',
  pull: 'Jala hacia abajo',
  swipe: 'Desliza de lado a lado',
  hold: 'Mantén presionado',
  shake: 'Mueve de un lado a otro',
  spin: 'Gira el dedo en círculo',
}

function plural(word: string): string {
  if (/[aeiou]$/i.test(word)) {
    return `${word}s`
  }
  return `${word}es`
}

function joinEs(parts: string[]): string {
  const sentence =
    parts.length <= 1
      ? parts[0] ?? ''
      : parts.length === 2
        ? `${parts[0]} y ${parts[1]}`
        : `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

export function kitchenOrderSpanish(order: KitchenOrder): string {
  const parts = order.items.map(({ word, quantity }) => {
    if (word.countable === false) {
      return word.spanish
    }
    if (quantity === 1) {
      const feminine = /a$/i.test(word.spanish)
      return `${feminine ? 'una' : 'un'} ${word.spanish}`
    }
    return `${NUMBERS[quantity] ?? String(quantity)} ${plural(word.spanish)}`
  })
  return joinEs(parts)
}

function clothingGender(id: string): 'm' | 'f' {
  return CLOTHING_GENDER[id] ?? 'm'
}

function colorFor(color: VocabWord, gender: 'm' | 'f', pluralize: boolean): string {
  let base = gender === 'f' ? COLOR_FEM[color.id] ?? color.spanish : color.spanish
  if (pluralize) {
    base = plural(base)
  }
  return base
}

export function luggageOrderSpanish(order: LuggageOrder): string {
  const parts = order.items.map((item) => {
    const gender = clothingGender(item.clothing.id)
    const color = item.color
    if (item.clothing.pair) {
      const noun =
        item.clothing.id === 'pants'
          ? 'pantalones'
          : plural(item.clothing.spanish)
      const colorEs = colorFor(color, gender, true)
      if (item.quantity === 1) {
        return `un par de ${noun} ${colorEs}`
      }
      return `${NUMBERS[item.quantity] ?? String(item.quantity)} pares de ${noun} ${colorEs}`
    }
    if (item.quantity === 1) {
      const article = gender === 'f' ? 'una' : 'un'
      const colorEs = colorFor(color, gender, false)
      return `${article} ${item.clothing.spanish} ${colorEs}`
    }
    const colorEs = colorFor(color, gender, true)
    return `${NUMBERS[item.quantity] ?? String(item.quantity)} ${plural(item.clothing.spanish)} ${colorEs}`
  })
  return joinEs(parts)
}

export function roomOrderSpanish(order: RoomOrder): string {
  const gender = OBJECT_GENDER[order.object.id] ?? 'm'
  const article = gender === 'f' ? 'la' : 'el'
  return `Pon ${article} ${order.object.spanish} ${PREP_ES[order.preposition.id] ?? order.preposition.spanish} la cama.`
}

export function bodyPhraseSpanish(part: VocabWord): string {
  const gender = BODY_GENDER[part.id] ?? 'm'
  return `Me duele ${gender === 'f' ? 'la' : 'el'} ${part.spanish}.`
}

export function whereWordSpanish(word: VocabWord): string {
  const pack = word.pack as WherePack
  return `${word.spanish} → ${PACK_ES[pack] ?? pack}`
}

export function whereWordEnglish(word: VocabWord): string {
  return `${word.english} → ${word.pack}`
}
