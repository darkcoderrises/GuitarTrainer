import { pc, tones, type Formula } from './theory'

export const tunings = {
  'Standard': [40,45,50,55,59,64],
  'Drop D': [38,45,50,55,59,64],
  'DADGAD': [38,45,50,55,57,62],
  'All fourths': [40,45,50,55,60,65],
}
export type Note = { string: number; fret: number; midi: number }
export const noteAt = (tuning: number[], string: number, fret: number): Note => ({string,fret,midi:tuning[string]+fret})
export const noteKey = ({string,fret}: Note) => string + ':' + fret
export const fretboard = (tuning: number[], frets: number) => tuning.flatMap((_, string) => Array.from({length:frets+1}, (_,fret) => noteAt(tuning,string,fret)))
export function voicings(tuning: number[], frets: number, root: number, type: Formula, wanted = tones(root,type), all = false) {
  const found = new Map<string, Note[]>()
  for (let start = 1; start <= frets; start++) {
    const options = tuning.map((_, string) =>
      [0,...Array.from({length:Math.min(4,frets-start+1)},(_,i)=>start+i)]
        .map(fret=>noteAt(tuning,string,fret)).filter(n=>wanted.includes(pc(n.midi))))
    function search(string: number, notes: Note[]) {
      if (notes.length + tuning.length - string < wanted.length) return
      if (string === tuning.length) {
        if (wanted.every(p=>notes.some(n=>pc(n.midi)===p))) found.set(notes.map(noteKey).join(','),notes)
        return
      }
      search(string+1,notes)
      options[string].forEach(note=>search(string+1,[...notes,note]))
    }
    search(0,[])
  }
  const rank = (notes: Note[]) => {
    const fretted = notes.filter(n=>n.fret>0).map(n=>n.fret)
    const gaps = notes.at(-1)!.string - notes[0].string + 1 - notes.length
    return Math.max(0,...fretted)/8 + (fretted.length ? Math.max(...fretted)-Math.min(...fretted) : 0) * .6
      + gaps * 2 - notes.length * .36 + (pc(Math.min(...notes.map(n=>n.midi)))===root ? 0 : 1.4)
  }
  const ordered = [...found.values()].sort((a,b)=>rank(a)-rank(b))
  if(all)return ordered
  const groups = wanted.map(p=>ordered.filter(ns=>pc(Math.min(...ns.map(n=>n.midi)))===p))
  const useful = new Set(groups.flatMap(group=>group.slice(0,4)))
  for (let fret=0; fret<=frets; fret+=4) {
    const nearby = ordered.find(ns=>Math.max(...ns.map(n=>n.fret))>=fret && Math.max(...ns.map(n=>n.fret))<fret+4)
    if (nearby) useful.add(nearby)
  }
  ordered.slice(0,12).forEach(ns=>useful.add(ns))
  return [...useful]
}
