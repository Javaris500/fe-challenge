export type SoundKind = 'start' | 'stop' | 'win' | 'jackpot' | 'even'

export interface SoundPlayer {
  play: (kind: SoundKind) => void
}

type Wave = OscillatorType

interface Note {
  freq: number
  duration: number
  wave: Wave
  volume: number
  delay: number
}

const WIN_NOTES = [523, 659, 784]

const SCORES: Record<SoundKind, Note[]> = {
  start: [
    { freq: 180, duration: 0.09, wave: 'triangle', volume: 0.06, delay: 0 },
    { freq: 260, duration: 0.09, wave: 'triangle', volume: 0.05, delay: 0.06 }
  ],
  stop: [{ freq: 120, duration: 0.07, wave: 'square', volume: 0.05, delay: 0 }],
  win: WIN_NOTES.map((freq, i) => ({
    freq,
    duration: 0.22,
    wave: 'triangle' as Wave,
    volume: 0.09,
    delay: i * 0.09
  })),
  // The win run twice, an octave apart, then a held chord
  jackpot: [
    ...[...WIN_NOTES, ...WIN_NOTES.map((f) => f * 2)].map((freq, i) => ({
      freq,
      duration: 0.2,
      wave: 'triangle' as Wave,
      volume: 0.08,
      delay: i * 0.08
    })),
    ...[1047, 1319, 1568].map((freq) => ({
      freq,
      duration: 0.9,
      wave: 'triangle' as Wave,
      volume: 0.05,
      delay: 0.5
    }))
  ],
  even: [{ freq: 440, duration: 0.18, wave: 'sine', volume: 0.06, delay: 0 }]
}

/** Generated tones only: no audio files, so it works offline. */
export function createSound(): SoundPlayer {
  let context: AudioContext | null = null

  const tone = (ctx: AudioContext, note: Note): void => {
    const at = ctx.currentTime + note.delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = note.wave
    osc.frequency.setValueAtTime(note.freq, at)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(note.volume, at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + note.duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(at)
    osc.stop(at + note.duration + 0.02)
  }

  return {
    play(kind: SoundKind): void {
      try {
        if (!context) context = new AudioContext()
        if (context.state === 'suspended') void context.resume()
        const ctx = context
        SCORES[kind].forEach((note) => tone(ctx, note))
      } catch {
        // Sound is optional; don't let it break a spin.
      }
    }
  }
}
