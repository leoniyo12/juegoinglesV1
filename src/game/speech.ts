let pendingSpeech: number | null = null
let cachedVoices: SpeechSynthesisVoice[] = []
let voicesBound = false

export interface SpeakOptions {
  onStart?: () => void
}

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null
  }
  return window.speechSynthesis
}

function getUtterance(): typeof SpeechSynthesisUtterance | null {
  if (typeof SpeechSynthesisUtterance === 'undefined') {
    return null
  }
  return SpeechSynthesisUtterance
}

function refreshVoices(synth: SpeechSynthesis): void {
  cachedVoices = synth.getVoices()

  if (voicesBound) {
    return
  }
  voicesBound = true
  synth.addEventListener('voiceschanged', () => {
    cachedVoices = synth.getVoices()
  })
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  return (
    cachedVoices.find((voice) => voice.lang === 'en-US' && voice.localService) ??
    cachedVoices.find((voice) => voice.lang === 'en-US') ??
    cachedVoices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
  )
}

export function isSpeechSupported(): boolean {
  return getSynth() !== null && getUtterance() !== null
}

export function hasSpeechVoices(): boolean {
  const synth = getSynth()
  if (!synth) {
    return false
  }
  refreshVoices(synth)
  return cachedVoices.length > 0
}

export function unlockSpeech(): void {
  const synth = getSynth()
  const Utterance = getUtterance()
  if (!synth || !Utterance) {
    return
  }
  refreshVoices(synth)
  synth.resume()

  const utterance = new Utterance(' ')
  utterance.volume = 0
  synth.speak(utterance)
}

export function speakEnglish(text: string, options: SpeakOptions = {}): void {
  const synth = getSynth()
  const Utterance = getUtterance()
  if (!synth || !Utterance) {
    return
  }

  refreshVoices(synth)

  if (pendingSpeech !== null) {
    window.clearTimeout(pendingSpeech)
    pendingSpeech = null
  }

  const speakNow = () => {
    const utterance = new Utterance(text)
    utterance.lang = 'en-US'
    utterance.rate = 0.9
    utterance.pitch = 1.05
    utterance.onstart = () => options.onStart?.()

    const voice = pickEnglishVoice()
    if (voice) {
      utterance.voice = voice
    }

    synth.resume()
    synth.speak(utterance)
  }

  if (synth.speaking || synth.pending) {
    synth.cancel()
    pendingSpeech = window.setTimeout(() => {
      pendingSpeech = null
      speakNow()
    }, 90)
    return
  }

  speakNow()
}

export function stopSpeaking(): void {
  if (pendingSpeech !== null) {
    window.clearTimeout(pendingSpeech)
    pendingSpeech = null
  }
  getSynth()?.cancel()
}
