import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { blocks, pentatonicPositions } from './geometry'
import { noteKey, tunings } from './fretboard'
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
