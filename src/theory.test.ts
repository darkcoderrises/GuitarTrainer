import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { chords, chordsInScale, containingScales, detect, frequency, pc, scales, spelled, tones } from './theory'
import { noteAt, tunings, voicings } from './fretboard'

describe('music theory',()=>{
  const examples: [number[],number,string][] = [
    [[48,52,55],0,''],
    [[45,48,52],9,'m'],
    [[48,52,55,59],0,'maj7'],
    [[48,52,55,58],0,'7'],
    [[50,53,57,60],2,'m7'],
  ]
  for (const [notes,root,suffix] of examples) it('detects '+notes.join(', '),()=>{
    const found=detect(notes)[0]
    assert.deepEqual([found.root,found.type.suffix,found.missing],[root,suffix,[]])
  })
  it('keeps ambiguous complete matches and labels inversions and partials',()=>{
    assert.deepEqual(detect([48,50,55]).filter(d=>!d.missing.length).map(d=>d.type.suffix),['sus2','sus4'])
    assert.deepEqual(detect([52,55,60],0)[0].bassIndex,1)
    assert.deepEqual(detect([48,52,58],0).find(d=>d.type.suffix==='7')?.missing,[7])
  })
  it('uses MIDI and key-aware note spelling',()=>{
    assert.deepEqual(tunings.Standard.map((_,s)=>noteAt(tunings.Standard,s,12).midi),[52,57,62,67,71,76])
    assert.deepEqual(frequency(69),440)
    assert.deepEqual(spelled('A',scales[0]),['A','C','D','E','G'])
    assert.deepEqual(spelled('A',scales[1]),['A','B','C♯','E','F♯'])
    assert.deepEqual(spelled('F',scales[2]),['F','G','A','B♭','C','D','E'])
  })
  it('finds chords and scales by containment',()=>{
    const pitches=tones(9,scales[0])
    const results=chordsInScale(pitches)
    assert.deepEqual(results.some(r=>r.root===9&&r.type.suffix==='m'&&!r.missing.length),true)
    assert.deepEqual(results.some(r=>r.root===2&&r.type.suffix==='sus4'&&!r.missing.length),true)
    assert.deepEqual(results.some(r=>r.root===2&&r.type.suffix==='m'&&r.missing.length===1),true)
    assert.deepEqual(results.some(r=>r.root===7&&r.type.suffix==='sus4'&&!r.missing.length),true)
    assert.deepEqual(containingScales([9,0,4]).some(r=>r.root===9&&r.index===0),true)
  })
  it('generates distinct, complete guitar voicings including inversions',()=>{
    const generated = voicings(tunings.Standard,22,9,chords[1])
    assert.ok(generated.length>5)
    assert.deepEqual(new Set(generated.map(ns=>pc(Math.min(...ns.map(n=>n.midi))))),new Set([9,0,4]))
    generated.forEach(ns=>{
      assert.deepEqual(new Set(ns.map(n=>n.string)).size,ns.length)
      assert.deepEqual(new Set(ns.map(n=>pc(n.midi))),new Set([9,0,4]))
    })
  })
})
