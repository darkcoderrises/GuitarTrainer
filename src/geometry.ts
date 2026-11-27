import { noteAt, type Note } from './fretboard'
import { pc, type Formula } from './theory'

type Kind = 'square' | 'rectangle'
type Row = { kind: Kind; notes: [Note,Note] }
export type Position = { number: number; anchor: number; rows: Row[] }
export const usesMinorCore = (scale: Formula) => !scale.semitones.includes(4)
const intervals = [0,2,4,7,9]
export function pentatonicPositions(tuning: number[], frets: number, root: number, minor: boolean): Position[] {
  const relativeMajor = pc(root + (minor ? 3 : 0))
  // Fret Science form 1 begins on degree 6 of the relative major.
  const order = [9,0,2,4,7]
  return order.flatMap((degree, index) => {
    const base = pc(relativeMajor + degree - tuning[0])
    const copies: Position[] = []
    for (let anchor = base-12; anchor <= frets+12; anchor += 12) {
      let normalizedFret = anchor
      const rows = tuning.map((open,string): Row => {
        const left = pc(tuning[0]+5*string+normalizedFret-relativeMajor)
        const next = intervals[(intervals.indexOf(left)+1)%intervals.length]
        const width = pc(next-left)
        const fret = normalizedFret + tuning[0]+5*string-open
        // The stack-to-rectangle transition is one fret toward the nut.
        if (left === 0) normalizedFret--
        return {kind:width===3?'rectangle':'square',notes:[noteAt(tuning,string,fret),noteAt(tuning,string,fret+width)]}
      })
      if (rows.some(row=>row.notes.some(n=>n.fret>=0 && n.fret<=frets))) copies.push({number:index+1,anchor,rows})
    }
    return copies
  })
}
export function blocks(position: Position) {
  const groups: Row[][] = []
  for (const row of position.rows) {
    const group = groups.at(-1)
    if (group?.[0].kind === row.kind) group.push(row)
    else groups.push([row])
  }
  return groups
}

export function scalePositionNotes(position: Position, neck: Note[], scale: number[], core: number[]) {
  return neck.filter(note=>{
    const pitch=pc(note.midi)
    if(!scale.includes(pitch))return false
    const row=position.rows[note.string].notes
    if(core.includes(pitch))return row.some(n=>n.fret===note.fret)
    if(note.fret<row[0].fret-1 || note.fret>row[1].fret+1)return false

    const down=Math.min(...scale.map(other=>pc(pitch-other)||12))
    const up=Math.min(...scale.map(other=>pc(other-pitch)||12))
    return row.some(n=>n.midi===note.midi-down || n.midi===note.midi+up)
  })
}

export function closestScalePosition(positions: Position[], neck: Note[], scale: number[], core: number[], selected: Note[]) {
  if (!selected.length) return undefined
  let best: {position: Position; matches: number; distance: number; centerDistance: number} | undefined
  const selectedCenter=selected.reduce((total,n)=>total+n.fret,0)/selected.length
  for (const position of positions) {
    const notes=scalePositionNotes(position,neck,scale,core)
    if (!notes.length) continue
    const matches=selected.filter(note=>notes.some(n=>n.string===note.string&&n.fret===note.fret)).length
    const first=Math.min(...notes.map(n=>n.fret))
    const last=Math.max(...notes.map(n=>n.fret))
    const distance=selected.reduce((total,n)=>total+Math.max(first-n.fret,n.fret-last,0),0)
    const centerDistance=Math.abs(selectedCenter-(first+last)/2)
    if (!best || matches>best.matches || (matches===best.matches &&
      (distance<best.distance || (distance===best.distance && centerDistance<best.centerDistance)))) {
      best={position,matches,distance,centerDistance}
    }
  }
  return best?.position
}
