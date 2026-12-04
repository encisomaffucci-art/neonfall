/**
 * Синтезированные звуки на WebAudio: без ассетов и загрузки.
 * Контекст создаётся по первому тапу — так требует iOS Safari.
 */
class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private muted = readMuted()
  private readonly volume = 0.5

  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!Ctor) return

      this.ctx = new Ctor()
      const compressor = this.ctx.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.knee.value = 20
      compressor.ratio.value = 6
      compressor.attack.value = 0.003
      compressor.release.value = 0.25

      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.master.connect(compressor)
      compressor.connect(this.ctx.destination)
      this.noiseBuffer = this.makeNoise()
    }

    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  get isMuted(): boolean {
    return this.muted
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (this.master) this.master.gain.value = muted ? 0 : this.volume
    try {
      localStorage.setItem('arrowfall.muted', muted ? '1' : '0')
    } catch {
      /* ignore */
    }
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted)
    return this.muted
  }

  shoot(): void {
    this.noise(0.08, 0.22, 'highpass', 1400)
    this.tone(330, 0.07, 'triangle', 0.1, 150)
  }

  hit(crit = false): void {
    this.tone(170, 0.09, 'sine', 0.22, 70)
    this.noise(0.05, 0.1, 'lowpass', 900)
    if (crit) this.tone(900, 0.07, 'square', 0.06, 620, 0.02)
  }

  kill(): void {
    this.noise(0.14, 0.16, 'bandpass', 700)
    this.tone(220, 0.13, 'sawtooth', 0.06, 80)
  }

  hurt(): void {
    this.tone(110, 0.18, 'square', 0.16, 55)
    this.noise(0.12, 0.12, 'lowpass', 500)
  }

  heal(): void {
    this.tone(660, 0.12, 'sine', 0.1)
    this.tone(880, 0.16, 'sine', 0.08, undefined, 0.06)
  }

  chain(): void {
    this.noise(0.12, 0.12, 'highpass', 2400)
    this.tone(1400, 0.08, 'square', 0.04, 700)
  }

  bossCast(): void {
    this.tone(70, 0.4, 'sawtooth', 0.13, 45)
    this.noise(0.35, 0.1, 'lowpass', 320)
  }

  bossDown(): void {
    this.noise(0.6, 0.3, 'lowpass', 1400)
    this.tone(120, 0.7, 'sine', 0.2, 40)
    this.tone(240, 0.5, 'triangle', 0.1, 60, 0.05)
  }

  wave(): void {
    this.tone(330, 0.5, 'sine', 0.07)
    this.tone(495, 0.5, 'sine', 0.045, undefined, 0.03)
  }

  clear(): void {
    this.tone(523, 0.2, 'triangle', 0.08)
    this.tone(784, 0.28, 'triangle', 0.07, undefined, 0.1)
  }

  door(): void {
    this.tone(300, 0.35, 'sine', 0.09, 900)
    this.noise(0.3, 0.06, 'highpass', 1600)
  }

  death(): void {
    this.tone(300, 0.9, 'sawtooth', 0.12, 60)
    this.noise(0.6, 0.08, 'lowpass', 400)
  }

  upgrade(): void {
    ;[523, 659, 784].forEach((freq, index) => {
      this.tone(freq, 0.18, 'triangle', 0.09, undefined, index * 0.08)
    })
  }

  chest(): void {
    this.noise(0.25, 0.1, 'bandpass', 420)
    this.tone(660, 0.3, 'sine', 0.09, undefined, 0.2)
    this.tone(990, 0.3, 'sine', 0.05, undefined, 0.25)
  }

  loot(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    const notes =
      rarity === 'legendary'
        ? [523, 659, 784, 1046, 1318]
        : rarity === 'epic'
          ? [523, 659, 784, 1046]
          : rarity === 'rare'
            ? [523, 659, 784]
            : [523, 659]

    notes.forEach((freq, index) => {
      this.tone(freq, 0.3, 'triangle', 0.09, undefined, 0.1 + index * 0.09)
    })

    if (rarity === 'legendary' || rarity === 'epic') {
      this.noise(0.4, 0.06, 'highpass', 3000, 0.15)
    }
  }

  energy(): void {
    this.tone(880, 0.1, 'sine', 0.09)
    this.tone(1320, 0.16, 'sine', 0.07, undefined, 0.06)
  }

  click(): void {
    this.tone(900, 0.03, 'square', 0.04, 700)
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    gain: number,
    slideTo?: number,
    delay = 0,
  ): void {
    const ctx = this.ctx
    if (!ctx || !this.master || this.muted) return

    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const envelope = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration)
    }

    envelope.gain.setValueAtTime(0.0001, start)
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), start + 0.008)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)

    osc.connect(envelope)
    envelope.connect(this.master)
    osc.start(start)
    osc.stop(start + duration + 0.03)
  }

  private noise(
    duration: number,
    gain: number,
    filterType: BiquadFilterType,
    freq: number,
    delay = 0,
  ): void {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.noiseBuffer || this.muted) return

    const start = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    source.buffer = this.noiseBuffer

    const filter = ctx.createBiquadFilter()
    filter.type = filterType
    filter.frequency.setValueAtTime(freq, start)
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.3), start + duration)

    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(gain, start)
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration)

    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(this.master)
    source.start(start)
    source.stop(start + duration + 0.03)
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx as AudioContext
    const length = Math.floor(ctx.sampleRate * 0.6)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
    return buffer
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem('arrowfall.muted') === '1'
  } catch {
    return false
  }
}

export const audio = new AudioEngine()
