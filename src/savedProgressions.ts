import type { Note } from './fretboard'
import type { ProgressionPlayback } from './progressions'
import { defaultVoicingFilter, stringGroups, type VoicingFilter } from './progressionVoicings'
import { chords, scales, type Formula } from './theory'

export type SavedBar={root:string;pitch:number;type:Formula;notes:Note[];position?:string;fretRange?:[number,number]}
export type SavedProgression={
  id:string; name:string; summary?:string; recorded?:boolean; filter?:VoicingFilter; scaleIndex?:number; loop?:boolean; root:string; tempo:number; mode:ProgressionPlayback; bars:SavedBar[]
}

function readFilter(value:Partial<VoicingFilter>|undefined):VoicingFilter|undefined {
  if(!value||typeof value!=='object')return undefined
  return {
    ...defaultVoicingFilter,
    fingering:value.fingering==='open'||value.fingering==='fretted'?value.fingering:'any',
    strings:stringGroups.includes(value.strings??'')?value.strings!:'',
    threeNotes:value.threeNotes===true,
    neck:value.neck==='low'||value.neck==='middle'||value.neck==='high'?value.neck:'any',
    spread:value.spread==='compact'||value.spread==='wide'?value.spread:'any',
  }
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
        const range=bar.fretRange
        const fretRange:[number,number]|undefined=Array.isArray(range)&&range.length===2&&range.every(n=>Number.isInteger(n)&&n>=0&&n<=24)&&range[0]<=range[1]
          ?[range[0],range[1]]:undefined
        bars.push({root:bar.root,pitch:bar.pitch,type,notes:bar.notes,position:typeof bar.position==='string'?bar.position:undefined,fretRange})
      }
      return [{id:item.id,name:item.name,recorded:item.recorded===true,filter:readFilter(item.filter),scaleIndex:Number.isInteger(item.scaleIndex)&&scales[item.scaleIndex]?item.scaleIndex:undefined,loop:typeof item.loop==='boolean'?item.loop:undefined,summary:typeof item.summary==='string'?item.summary:undefined,root:item.root,tempo:item.tempo,mode:item.mode,bars}]
    })
  }catch{return []}
}
