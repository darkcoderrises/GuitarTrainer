import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { blocks, closestScalePosition, pentatonicPositions, scalePositionNotes, usesMinorCore } from './geometry'
import { fretboard, noteKey, tunings } from './fretboard'
import { pc, scales, tones } from './theory'

describe('pentatonic geometry',()=>{
  it('matches the conventional A minor form 1 and its standard-tuning warp',()=>{
    const position=pentatonicPositions(tunings.Standard,22,9,true).find(p=>p.number===1&&p.anchor===5)!
    assert.deepEqual(position.rows.map(row=>row.notes.map(n=>n.fret)),[[5,8],[5,7],[5,7],[5,7],[5,8],[5,8]])
    assert.deepEqual(blocks(position).map(group=>[group[0].kind,group.length]),[['rectangle',1],['square',3],['rectangle',2]])
    const warp=pentatonicPositions(tunings.Standard,22,9,true).find(p=>p.anchor===8)!
    assert.deepEqual(warp.rows[4].notes[0].fret,warp.rows[3].notes[0].fret+1)
  })
  it('preserves relative major/minor geometry and transposes every position',()=>{
    const minor=pentatonicPositions(tunings.Standard,24,9,true)
    assert.deepEqual(minor,pentatonicPositions(tunings.Standard,24,0,false))
    const transposed=pentatonicPositions(tunings.Standard,24,10,true)
    for(const position of minor.filter(p=>p.anchor>=0&&p.anchor<=18)){
      const next=transposed.find(p=>p.anchor===position.anchor+1&&p.number===position.number)!
      assert.deepEqual(next.rows.map(r=>r.notes.map(n=>n.fret-1)),position.rows.map(r=>r.notes.map(n=>n.fret)))
    }
  })
  it('covers the complete neck with shared edges in every key and supported tuning',()=>{
    for(const tuning of Object.values(tunings)) for(let root=0;root<12;root++){
      const result=pentatonicPositions(tuning,22,root,true)
      const allowed=tones(root,scales[0])
      assert.deepEqual(new Set(result.map(p=>p.number)).size,5)
      const positions=new Set(result.flatMap(p=>p.rows.flatMap(r=>r.notes.map(noteKey))))
      for(let string=0;string<6;string++) for(let fret=0;fret<=22;fret++){
        assert.deepEqual(positions.has(string+':'+fret),allowed.includes(pc(tuning[string]+fret)))
      }
      const sorted=result.sort((a,b)=>a.anchor-b.anchor)
      for(let i=1;i<sorted.length;i++) for(let s=0;s<6;s++){
        assert.deepEqual(sorted[i-1].rows[s].notes[1].fret,sorted[i].rows[s].notes[0].fret)
      }
    }
  })
})

it('uses the matching pentatonic foundation and includes exactly the adjacent scale notes on each string',()=>{
  const tuning=tunings.Standard
  const neck=fretboard(tuning,22)
  for (const scale of scales) {
    const minor=usesMinorCore(scale)
    const scalePitches=tones(9,scale)
    const core=tones(9,scales[minor?0:1])
    assert.ok(core.every(pitch=>scalePitches.includes(pitch)),scale.label)
    const position=pentatonicPositions(tuning,22,9,minor).find(p=>p.number===1&&p.anchor>=0)!
    const notes=scalePositionNotes(position,neck,scalePitches,core)
    const coreNotes=position.rows.flatMap(row=>row.notes)
    assert.deepEqual(notes.filter(note=>core.includes(pc(note.midi))).map(noteKey),coreNotes.map(noteKey))
    assert.deepEqual(new Set(notes.map(note=>pc(note.midi))),new Set(scalePitches))
    const expected=neck.filter(note=>{
      if(!scalePitches.includes(pc(note.midi))||core.includes(pc(note.midi)))return false
      const row=position.rows[note.string].notes
      if(note.fret<row[0].fret-1 || note.fret>row[1].fret+1)return false
      return row.some(anchor=>{
        const lower=Math.min(note.midi,anchor.midi)
        const upper=Math.max(note.midi,anchor.midi)
        return !Array.from({length:upper-lower-1},(_,i)=>lower+i+1).some(midi=>scalePitches.includes(pc(midi)))
      })
    })
    assert.deepEqual(notes.filter(note=>!core.includes(pc(note.midi))).map(noteKey),expected.map(noteKey))
  }
})

it('includes G sharp beside the G-string root in A major position 1',()=>{
  const tuning=tunings.Standard
  const position=pentatonicPositions(tuning,22,9,false).find(p=>p.number===1&&p.anchor===2)!
  const notes=scalePositionNotes(position,fretboard(tuning,22),tones(9,scales[2]),tones(9,scales[1]))
  assert.deepEqual(notes.filter(n=>n.string===3&&n.fret<=2).map(n=>[n.fret,n.midi]),[[1,56],[2,57]])
  assert.ok(!notes.some(n=>n.string===2&&n.fret===0))
  assert.ok(!notes.some(n=>n.string===2&&n.fret===6))
})

it('includes B and F beside the pentatonic notes in A natural minor position 1',()=>{
  const tuning=tunings.Standard
  const position=pentatonicPositions(tuning,22,9,true).find(p=>p.number===1&&p.anchor===5)!
  const notes=scalePositionNotes(position,fretboard(tuning,22),tones(9,scales[3]),tones(9,scales[0]))
  assert.ok(notes.some(n=>n.string===0&&n.fret===7&&n.midi===47))
  assert.ok(notes.some(n=>n.string===1&&n.fret===8&&n.midi===53))
  assert.ok(notes.some(n=>n.string===4&&n.fret===6&&n.midi===65))
})

it('opens a suggested scale in the position copy containing nearby selected frets',()=>{
  const tuning=tunings.Standard
  const neck=fretboard(tuning,22)
  const positions=pentatonicPositions(tuning,22,9,true)
  const pitches=tones(9,scales[0])
  const selected=neck.filter(n=>['0:17','0:20','1:19'].includes(noteKey(n)))
  const closest=closestScalePosition(positions,neck,pitches,pitches,selected)
  assert.equal(closest?.anchor,17)
  assert.equal(closest?.number,1)
  const other=neck.filter(n=>['0:8','0:10','1:10'].includes(noteKey(n)))
  assert.equal(closestScalePosition(positions,neck,pitches,pitches,other)?.number,2)
})
