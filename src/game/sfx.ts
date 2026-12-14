let context: AudioContext | null = null
let master: GainNode | null = null

interface ToneOptions {
  type?: OscillatorType
  gain?: number
  slideTo?: number
  delay?: number
}

interface NoiseOptions {
  gain?: number
  delay?: number
  cutoff?: number
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null
  }
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext
  if (!Ctor) {
    return null
  }
  if (!context) {
    context = new Ctor()
    master = context.createGain()
    master.gain.value = 0.16
    master.connect(context.destination)
  }
  if (context.state === 'suspended') {
    void context.resume()
  }
  return context
}

export function unlockSfx(): void {
  ensureContext()
}

function tone(frequency: number, duration: number, options: ToneOptions = {}) {
  const audio = ensureContext()
  if (!audio || !master) {
    return
  }
  const start = audio.currentTime + (options.delay ?? 0)
  const oscillator = audio.createOscillator()
  const gain = audio.createGain()

  oscillator.type = options.type ?? 'sine'
  oscillator.frequency.setValueAtTime(Math.max(1, frequency), start)
  if (options.slideTo) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, options.slideTo),
      start + duration,
    )
  }

  const peak = Math.max(0.0002, options.gain ?? 0.5)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  oscillator.connect(gain)
  gain.connect(master)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.03)
}

function noise(duration: number, options: NoiseOptions = {}) {
  const audio = ensureContext()
  if (!audio || !master) {
    return
  }
  const start = audio.currentTime + (options.delay ?? 0)
  const length = Math.max(1, Math.floor(audio.sampleRate * duration))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)

  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / length)
  }

  const source = audio.createBufferSource()
  source.buffer = buffer
  const gain = audio.createGain()
  gain.gain.value = options.gain ?? 0.4

  let node: AudioNode = source
  if (options.cutoff) {
    const filter = audio.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = options.cutoff
    node.connect(filter)
    node = filter
  }

  node.connect(gain)
  gain.connect(master)
  source.start(start)
  source.stop(start + duration + 0.03)
}

export const sfx = {
  click(): void {
    tone(540, 0.055, { type: 'square', gain: 0.22, slideTo: 760 })
  },
  whoosh(): void {
    noise(0.16, { gain: 0.16, cutoff: 2200 })
    tone(240, 0.18, { type: 'sine', gain: 0.18, slideTo: 520 })
  },
  pop(): void {
    tone(620, 0.08, { type: 'triangle', gain: 0.28, slideTo: 940 })
  },
  drop(): void {
    tone(190, 0.12, { type: 'sine', gain: 0.32, slideTo: 90 })
  },
  tick(): void {
    tone(920, 0.035, { type: 'square', gain: 0.14 })
  },
  success(): void {
    tone(523, 0.09, { type: 'square', gain: 0.22 })
    tone(659, 0.09, { type: 'square', gain: 0.22, delay: 0.08 })
    tone(784, 0.13, { type: 'square', gain: 0.24, delay: 0.16 })
  },
  error(): void {
    tone(210, 0.16, { type: 'sawtooth', gain: 0.24, slideTo: 80 })
    noise(0.1, { gain: 0.12, cutoff: 900 })
  },
  explosion(): void {
    noise(0.26, { gain: 0.4, cutoff: 1600 })
    tone(110, 0.3, { type: 'sine', gain: 0.4, slideTo: 45 })
  },
  combo(level = 1): void {
    const base = 520 + Math.min(level, 10) * 55
    tone(base, 0.06, { type: 'square', gain: 0.2 })
    tone(base * 1.5, 0.08, { type: 'square', gain: 0.18, delay: 0.05 })
  },
  gameOver(): void {
    tone(320, 0.18, { type: 'sawtooth', gain: 0.24, slideTo: 220 })
    tone(210, 0.22, { type: 'sawtooth', gain: 0.24, slideTo: 120, delay: 0.16 })
    tone(110, 0.4, { type: 'sawtooth', gain: 0.22, slideTo: 55, delay: 0.36 })
  },
  win(): void {
    const notes = [523, 659, 784, 1047]
    notes.forEach((note, index) => {
      tone(note, 0.12, { type: 'square', gain: 0.22, delay: index * 0.08 })
    })
  },
}
