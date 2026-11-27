import { noteKey, type Note } from './fretboard'
import type { Position } from './geometry'
import { pc } from './theory'

export type PhraseStep = { note: Note; at: number }
export type PhraseMode = 'exact' | 'octave'
export type Region = { label: string; notes: Note[] }

export function positionRegions(positions: Position[], frets: number): Region[] {
  return [...positions].sort((a,b)=>a.anchor-b.anchor).flatMap(position=>{
    const notes=position.rows.flatMap(row=>row.notes).filter(n=>n.fret>=0 && n.fret<=frets)
    if (!notes.length) return []
    const range=notes.map(n=>n.fret)
    return [{label:'Position '+position.number+' · frets '+Math.min(...range)+'–'+Math.max(...range),notes}]
  })
}

export function placePhrase(steps: PhraseStep[], targets: Note[], transpose: number, mode: PhraseMode) {
  const choices=steps.map(({note})=>{
    const midi=note.midi+transpose
    return targets.filter(n=>mode==='exact'?n.midi===midi:pc(n.midi)===pc(midi))
  })
  const result: (Note|undefined)[]=Array(steps.length).fill(undefined)
  // Choose each run jointly so a fingering follows the melody and stays close on the neck.
  for (let start=0;start<choices.length;start++) {
    if (!choices[start].length) continue
    let end=start+1
    while (choices[end]?.length) end++
    const ranks: {cost:number; previous:number}[][]=[]
    for(let i=start;i<end;i++){
      const target=steps[i].note.midi+transpose
      ranks.push(choices[i].map(note=>{
        const pitchCost=Math.abs(note.midi-target)*.6
        if(i===start)return {cost:pitchCost,previous:-1}
        const interval=steps[i].note.midi-steps[i-1].note.midi
        return choices[i-1].reduce((best,old,index)=>{
          const cost=ranks[i-start-1][index].cost+pitchCost
            +Math.abs(note.midi-old.midi-interval)*1.6
            +Math.abs(note.string-old.string)*.65+Math.abs(note.fret-old.fret)*.45
          return cost<best.cost?{cost,previous:index}:best
        },{cost:Infinity,previous:-1})
      }))
    }
    let index=ranks.at(-1)!.reduce((best,rank,i,all)=> rank.cost<all[best].cost?i:best,0)
    for(let i=end-1;i>=start;i--){
      result[i]=choices[i][index]
      index=ranks[i-start][index].previous
    }
    start=end-1
  }
  return result
}

export function bestPhraseRegion(steps: PhraseStep[], regions: Region[], transpose: number, mode: PhraseMode) {
  let best: {region: Region; notes: (Note|undefined)[]; score:number} | undefined
  for (const region of regions) {
    const notes=placePhrase(steps,region.notes,transpose,mode)
    const score=notes.reduce((cost,note,i)=>note
      ? cost+Math.abs(note.midi-steps[i].note.midi-transpose)+Math.abs(note.fret-steps[i].note.fret)*.03
      : cost+1000,0)
    if (!best || score<best.score) best={region,notes,score}
  }
  return best
}

export function positionChordShapes(regions: Region[], pitches: number[], root: number, allowDoublings = false) {
  if(pitches.length<2) return []
  const shapes=new Map<string,Note[]>()
  for(const region of regions) {
    const options=Array.from({length:6},(_,string)=>region.notes.filter(note=>note.string===string&&pitches.includes(pc(note.midi))))
    function collect(string: number, current: Note[], remaining: number[]) {
      if(remaining.length>options.length-string)return
      if(string===options.length) {
        if(!remaining.length)shapes.set(current.map(noteKey).join(','),current)
        return
      }
      collect(string+1,current,remaining)
      for(const note of options[string]){
        const pitch=pc(note.midi)
        if(allowDoublings||remaining.includes(pitch))
          collect(string+1,[...current,note],remaining.filter(p=>p!==pitch))
      }
    }
    collect(0,[],pitches)
  }
  const bass=(notes:Note[])=>pc(Math.min(...notes.map(n=>n.midi)))
  const width=(notes:Note[])=>Math.max(...notes.map(n=>n.fret))-Math.min(...notes.map(n=>n.fret))
  return [...shapes.values()].sort((a,b)=>Number(bass(b)===root)-Number(bass(a)===root) || a.length-b.length || width(a)-width(b)
    || Math.min(...a.map(n=>n.fret))-Math.min(...b.map(n=>n.fret)))
}
