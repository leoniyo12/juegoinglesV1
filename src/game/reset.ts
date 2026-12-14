import { clearProgress } from './progress'
import { clearRushRecord } from './rush/record'

const VOCAB_PREFIX = 'juegoingles:vocab:'

export function resetAllProgress(): void {
  clearProgress()
  clearRushRecord()
  if (typeof localStorage === 'undefined') {
    return
  }
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (key && key.startsWith(VOCAB_PREFIX)) {
        keys.push(key)
      }
    }
    keys.forEach((key) => localStorage.removeItem(key))
  } catch {
    return
  }
}
