import { noteAt, type Note } from './fretboard'
import { pc } from './theory'

type Kind = 'square' | 'rectangle'
type Row = { kind: Kind; notes: [Note,Note] }
export type Position = { number: number; anchor: number; rows: Row[] }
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
