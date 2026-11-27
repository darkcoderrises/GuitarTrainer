import type { Note } from './fretboard'
import { chordColor, harmonicRole, harmonyName, listenToTransition, scaleListening, type Harmony } from './explainHarmony'
import { inversion, octave, pc, pitchName, spelled, tones, type Formula } from './theory'

type Props = {
  scale?:{root:string;type:Formula;position:string}
  chord?:Harmony
  progression?:{name:string;key:string;bar:number;bars:(Harmony&{numeral:string})[];loop:boolean}
  selected:Note[]
}

export function FretboardExplanation({scale,chord,progression,selected}:Props) {
  const chordNames=chord?spelled(chord.root,chord.type):[]
  const chordPitches=chord?tones(chord.pitch,chord.type):[]
  const bass=chord?.notes.reduce<Note|undefined>((lowest,n)=>!lowest||n.midi<lowest.midi?n:lowest,undefined)
  const bassIndex=bass?chordPitches.indexOf(pc(bass.midi)):-1
  const track=progression?.bars
  const current=progression&&track?.[progression.bar]
  const previous=progression&&(track?.[progression.bar-1]??(progression.loop?track?.at(-1):undefined))
  const next=progression&&(track?.[progression.bar+1]??(progression.loop?track?.[0]:undefined))
  const transition=current&&next?{from:current,to:next}:previous&&current?{from:previous,to:current}:undefined

  return <details className="surface fretboard-explanation">
    <summary>Explain</summary>
    <div className="fretboard-explanation-body">
      {progression&&current&&<section>
        <h3>How the harmony moves</h3>
        <p><strong>{progression.name}</strong> · bar {progression.bar+1} of {progression.bars.length} · {current.numeral} {harmonyName(current)}.</p>
        <p>{harmonicRole(current,progression.key,previous,next)}</p>
        {transition&&<p><strong>{harmonyName(transition.from)} → {harmonyName(transition.to)}</strong> · {listenToTransition(transition.from,transition.to)}</p>}
        <p><strong>Try it.</strong> Tap the two chord diagrams in Progressions in order. First listen only to the bass, then replay them and follow the highest note.</p>
      </section>}
      {scale&&<section>
        <h3>Hear the scale</h3>
        <p><strong>{scale.root} {scale.type.label.toLowerCase()}</strong> · {scale.position}. The square and rectangle show the pentatonic foundation.
          {scale.type.degrees.length>5&&' Purple dots show the additional scale notes.'}
        </p>
        <p>{scaleListening(scale.root,scale.type)}</p>
      </section>}
      {chord&&<section>
        <h3>Hear the chord</h3>
        <p><strong>{harmonyName(chord)}</strong> · {chordNames.map((note,i)=>note+' ('+chord.type.degrees[i]+')').join(' · ')}.
          {bassIndex>=0&&' '+inversion(bassIndex)+' puts '+chordNames[bassIndex]+' in the bass.'}
        </p>
        <p>{chordColor(chord)}</p>
        {!progression&&<p><strong>Try it.</strong> Play the chord, switch inversion, then play it again. Follow how the bass changes while the chord keeps its identity.</p>}
      </section>}
      {!scale&&!chord&&<p>{selected.length
        ?'You selected '+selected.map(n=>pitchName(n.midi)+octave(n.midi)).join(' · ')+'. Try a chord or scale suggestion and listen for the note that feels like home.'
        :'Click a fret to hear a note. Select a few notes for chord and scale suggestions, or choose a root to explore an overlay.'}</p>}
    </div>
  </details>
}
