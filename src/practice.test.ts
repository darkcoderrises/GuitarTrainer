import { strict as assert } from 'node:assert'
import { it } from 'node:test'
import { fretboard, noteAt, tunings } from './fretboard'
import { pentatonicPositions } from './geometry'
import { placePhrase, positionChordShapes, positionRegions } from './practice'
import { pc } from './theory'

it('maps a phrase to new strings while preserving exact MIDI and rhythm order', () => {
  const tuning=tunings.Standard
  const steps=[{note:noteAt(tuning,0,5),at:0},{note:noteAt(tuning,0,8),at:.3},{note:noteAt(tuning,1,7),at:.6}]
  const targets=fretboard(tuning,22).filter(n=>n.fret>=5&&n.fret<=12)
  assert.deepEqual(placePhrase(steps,targets,2,'exact').map(n=>n?.midi),[47,50,54])
  assert.deepEqual(placePhrase(steps,[],0,'exact'),[undefined,undefined,undefined])
  const higher=targets.filter(n=>n.midi>=57)
  assert.deepEqual(placePhrase(steps,higher,0,'octave').map(n=>n?.midi),[57,60,64])
})

it('enumerates complete triad inversions with one pitch per string inside a position copy', () => {
  const tuning=tunings.Standard
  const position=pentatonicPositions(tuning,22,9,true).find(p=>p.number===1&&p.anchor===5)!
  const regions=positionRegions([position],22)
  const shapes=positionChordShapes(regions,[9,0,4],9)
  assert.ok(shapes.length>3)
  assert.deepEqual(new Set(shapes.map(ns=>pc(Math.min(...ns.map(n=>n.midi))))),new Set([9,0,4]))
  assert.ok(shapes.every(ns=>ns.length===3&&new Set(ns.map(n=>n.string)).size===3&&ns.every(n=>n.fret>=5&&n.fret<=8)))
})

it('includes complete four-to-six string voicings with doubled chord tones for every Am inversion',()=>{
  const tuning=tunings.Standard
  const local=pentatonicPositions(tuning,22,9,true).find(p=>p.number===1&&p.anchor===5)!
  const regions=positionRegions([local],22)
  const notes=[9,0,4]
  const triads=positionChordShapes(regions,notes,9)
  const expanded=positionChordShapes(regions,notes,9,true)
  assert.ok(expanded.length>triads.length*2)
  for(const bass of notes)assert.ok(expanded.some(shape=>shape.length>3&&pc(Math.min(...shape.map(n=>n.midi)))===bass))
  assert.ok(expanded.some(shape=>shape.length===6))
  assert.ok(expanded.every(shape=>new Set(shape.map(n=>n.string)).size===shape.length))
})
