import type { Note } from './fretboard'
import type { ProgressionPlayback } from './progressions'
import { chords, type Formula } from './theory'

export type SavedBar={root:string;pitch:number;type:Formula;notes:Note[]}
export type SavedProgression={
  id:string; name:string; summary?:string; root:string; tempo:number; mode:ProgressionPlayback; bars:SavedBar[]
}

export const savedProgressionStorage='fretlab-saved-progressions'

export function decodeSavedProgressions(json:string):SavedProgression[] {
  try {
    const saved:unknown=JSON.parse(json)
    if(!Array.isArray(saved))return []
    return saved.flatMap(item=>{
      if(typeof item?.id!=='string'||typeof item.name!=='string'||typeof item.root!=='string'||
        !Number.isFinite(item.tempo)||item.tempo<30||item.tempo>300||
        (item.mode!=='chords'&&item.mode!=='arpeggio')||!Array.isArray(item.bars)||!item.bars.length)return []
      const bars:SavedBar[]=[]
      for(const bar of item.bars){
        const type=chords.find(chord=>chord.label===bar?.type?.label)
        if(!type||typeof bar.root!=='string'||!Number.isInteger(bar.pitch)||bar.pitch<0||bar.pitch>11||
          !Array.isArray(bar.notes)||bar.notes.length>6||!bar.notes.every((note:Note)=>
            Number.isInteger(note?.string)&&note.string>=0&&note.string<6&&
            Number.isInteger(note.fret)&&note.fret>=0&&note.fret<=24&&Number.isInteger(note.midi)&&note.midi>=0&&note.midi<=127))return []
        bars.push({root:bar.root,pitch:bar.pitch,type,notes:bar.notes})
      }
      return [{id:item.id,name:item.name,summary:typeof item.summary==='string'?item.summary:undefined,root:item.root,tempo:item.tempo,mode:item.mode,bars}]
    })
  }catch{return []}
}
