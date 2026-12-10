/** Tiny synthesized chimes (no audio files). */

let ctx: AudioContext | null = null

export function isMuted(): boolean {
  return localStorage.getItem('muted') === '1'
}

export function setMuted(muted: boolean) {
  localStorage.setItem('muted', muted ? '1' : '0')
}

function play(notes: number[], step: number, volume: number) {
  if (isMuted()) return
  try {
    ctx ??= new AudioContext()
    const now = ctx.currentTime
    notes.forEach((freq, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const t0 = now + i * step
      gain.gain.setValueAtTime(0, t0)
      gain.gain.linearRampToValueAtTime(volume, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t0)
      osc.stop(t0 + 0.65)
    })
  } catch {
    // Audio is optional.
  }
}

/** Small "XP gained" blip. */
export function playXp() {
  play([880, 1320], 0.07, 0.05)
}

/** Rising fanfare arpeggio for level ups. */
export function playLevelUp() {
  play([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.09, 0.07)
}
