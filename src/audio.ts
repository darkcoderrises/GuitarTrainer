import { frequency } from './theory'
import type { Note } from './fretboard'

export type Step = {notes: Note[]; at: number; duration: number; marker?: number}
export class GuitarAudio {
  private context?: AudioContext
  private master?: GainNode
  private voices = new Set<GainNode>()
  private timer?: number
  private steps: Step[] = []
  private start = 0
  private position = 0
  private queued = 0
  private shown = -1
  private cycle = 0
  private repeat = false
  private volume = .65
  private generation = 0
  private notify: (notes: Note[], state: 'playing'|'paused'|'stopped', marker?: number)=>void
  constructor(notify: GuitarAudio['notify']) { this.notify = notify }
  private async unlock() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.gain.value = this.volume
      const compressor = this.context.createDynamicsCompressor()
      this.master.connect(compressor).connect(this.context.destination)
    }
    await this.context.resume()
    return this.context
  }
  setVolume(value: number) {
    this.volume = value
    if (this.context && this.master) this.master.gain.setTargetAtTime(value,this.context.currentTime,.02)
  }
  private pluck(midi: number, at: number, length: number) {
    const context = this.context!
    const voice = context.createGain()
    voice.connect(this.master!)
    this.voices.add(voice)
    const damping = [1,.42,.23,.13,.08,.045]
    damping.forEach((level,index)=>{
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      oscillator.frequency.value = frequency(midi)*(index+1)
      envelope.gain.setValueAtTime(.0001,at)
      envelope.gain.exponentialRampToValueAtTime(.16*level,at+.008)
      envelope.gain.exponentialRampToValueAtTime(.0001,at+Math.max(.025,length/(1+index*.22)))
      oscillator.connect(envelope).connect(voice)
      oscillator.start(at)
      oscillator.stop(at+length+.015)
      oscillator.onended = () => {
        oscillator.disconnect()
        envelope.disconnect()
        if (index === 0) { voice.disconnect(); this.voices.delete(voice) }
      }
    })
  }
  async preview(midi: number) {
    const generation = this.generation
    try {
      const ctx = await this.unlock()
      if (generation === this.generation) this.pluck(midi,ctx.currentTime,.65)
    } catch { /* Browsers may suspend audio when the document is hidden. */ }
  }
  private silence() {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    this.timer = undefined
    this.voices.forEach(voice=>voice.disconnect())
    this.voices.clear()
  }
  stop() {
    this.generation++
    this.silence()
    this.position = 0
    this.steps = []
    this.notify([],'stopped')
  }
  pause() {
    if (this.timer === undefined || !this.context) return
    this.position = Math.max(0,this.context.currentTime-this.start)
    this.silence()
    this.notify([],'paused')
  }
  setLoop(loop: boolean) { this.repeat = loop }
  async play(steps: Step[], cycle: number, loop: boolean) {
    this.stop()
    this.steps = steps
    this.cycle = cycle
    this.repeat = loop
    await this.resume()
  }
  async resume() {
    if (!this.steps.length || this.timer !== undefined) return
    const generation = ++this.generation
    try {
      const ctx = await this.unlock()
      if (generation !== this.generation) return
      this.start = ctx.currentTime + .04 - this.position
      this.queued = Math.ceil(this.position/this.cycle)*this.steps.length
      const cycleStart = Math.floor(this.position/this.cycle)*this.steps.length
      const next = this.steps.findIndex(step=>step.at>=this.position%this.cycle)
      if (next >= 0) this.queued = cycleStart+next
      this.shown = this.queued-1
      this.notify([],'playing')
      const tick = () => {
        const time = ctx.currentTime-this.start
        while (this.repeat || this.queued<this.steps.length) {
          const step = this.steps[this.queued%this.steps.length]
          const at = step.at+Math.floor(this.queued/this.steps.length)*this.cycle
          if (at > time+.09) break
          if (at >= time-.05) step.notes.forEach(n=>this.pluck(n.midi,Math.max(ctx.currentTime,this.start+at),step.duration))
          this.queued++
        }
        while (this.shown+1<this.queued) {
          const index = this.shown+1
          const step = this.steps[index%this.steps.length]
          if (step.at+Math.floor(index/this.steps.length)*this.cycle > time) break
          this.shown++
          this.notify(step.notes,'playing',step.marker)
        }
        if (!this.repeat && time>=this.cycle) this.stop()
      }
      this.timer = window.setInterval(tick,20)
      tick()
    } catch { if (generation === this.generation) this.stop() }
  }
}
