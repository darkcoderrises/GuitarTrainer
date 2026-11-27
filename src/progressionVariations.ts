import type { Note } from './fretboard'
import type { SavedBar } from './savedProgressions'
import { chords, pc, rootPitch, scales, spell, tones, type Formula } from './theory'
import { chooseVoicingSpread, defaultVoicingFilter, isPlayableVoicing, progressionVoicings, voicingHandFret, voicingKey, voicingMovement, type VoicingFilter } from './progressionVoicings'

export type VariationBranch={kind:'Less color'|'More color'|'New voicing';bar:SavedBar;detail:string}

const colorOrder=['Major 7','Minor 7','Dominant 7','Dominant 9','Major 9','Minor 9','Add9','Minor 11','Dominant 13','Major 13','Minor 13']
const rankColor=(type:Formula)=>{const index=colorOrder.indexOf(type.label);return index<0?colorOrder.length:index}
const bass=(notes:Note[])=>pc(Math.min(...notes.map(note=>note.midi)))
const label=(bar:SavedBar)=>bar.root+bar.type.suffix
const handDistance=(a:Note[],b:Note[])=>a.length&&b.length?Math.abs(voicingHandFret(a)-voicingHandFret(b)):0

export function explorationFilter(bars:SavedBar[],filter?:VoicingFilter):VoicingFilter {
  const sounding=bars.filter(bar=>bar.notes.length)
  const three=sounding.length>0&&sounding.every(bar=>bar.notes.length===3)
  const strings=three?sounding[0].notes.map(note=>note.string).join(','):''
  const sameStrings=strings&&sounding.every(bar=>bar.notes.map(note=>note.string).join(',')===strings)
  return {...defaultVoicingFilter,...filter,threeNotes:!!filter?.threeNotes||three,strings:filter?.strings||(sameStrings?strings:'')}
}

function voicingSearch(tuning:number[],frets:number,filter:VoicingFilter) {
  const cache=new Map<string,Note[][]>()
  return (pitch:number,type:Formula)=>{
    const key=pitch+':'+type.label
    const cached=cache.get(key)
    if(cached)return cached
    const options=progressionVoicings(tuning,frets,pitch,type,{...filter,spread:'any'}).filter(isPlayableVoicing)
    const {choices}=chooseVoicingSpread(options,filter.spread)
    cache.set(key,choices)
    return choices
  }
}

function withinSavedRange(options:Note[][],range?:[number,number]){
  return range?options.filter(notes=>notes.every(note=>note.fret>=range[0]&&note.fret<=range[1])):options
}

function nearbyShapes(options:Note[][],previous:Note[],next:Note[],original:Note[]=[]) {
  const beforeLimit=Math.max(3,handDistance(previous,original.length?original:next))
  const afterLimit=Math.max(3,handDistance(next,original.length?original:previous))
  const ranked=options.filter(notes=>
    handDistance(previous,notes)<=beforeLimit&&handDistance(notes,next)<=afterLimit&&handDistance(original,notes)<=3
  ).map(notes=>({
    notes,score:voicingMovement(previous,notes)+voicingMovement(notes,next)+.6*voicingMovement(original,notes)
  })).sort((a,b)=>a.score-b.score)
  return ranked.filter((item,i)=>i<3&&item.score<=ranked[0].score+5).map(item=>item.notes)
}

export function progressionVariations(bars:SavedBar[],tuning:number[],frets:number,key?:string,filter=explorationFilter(bars)) {
  const tonic=rootPitch(key??'')
  const home=bars.find(bar=>bar.pitch===tonic)
  const keyPitches=tonic<0?undefined:tones(tonic,scales[home?.type.degrees.includes('♭3')?3:2])
  const getVoicings=voicingSearch(tuning,frets,filter)
  return bars.map((bar,index):VariationBranch[]=>{
    const previous=bars.length>1?bars[(index+bars.length-1)%bars.length].notes:[]
    const next=bars.length>1?bars[(index+1)%bars.length].notes:[]
    const nearby=(options:Note[][])=>nearbyShapes(withinSavedRange(options,bar.fretRange),previous,next,bar.notes)
    const current=tones(bar.pitch,bar.type)
    const simpler=chords.filter(type=>type.semitones.length<current.length&&tones(bar.pitch,type).every(note=>current.includes(note)))
      .sort((a,b)=>b.semitones.length-a.semitones.length)
    const outside=(type:Formula)=>keyPitches?tones(bar.pitch,type).filter(note=>!keyPitches.includes(note)).length:0
    const richer=chords.filter(type=>type.semitones.length>current.length&&current.every(note=>tones(bar.pitch,type).includes(note)))
      .sort((a,b)=>outside(a)-outside(b)||rankColor(a)-rankColor(b)||a.semitones.length-b.semitones.length)
    const branches:VariationBranch[]=[]
    const addColors=(types:Formula[],kind:'Less color'|'More color',limit:number)=>{
      let added=0
      for(const type of types){
        const shapes=nearby(getVoicings(bar.pitch,type))
        if(!shapes.length)continue
        const degrees=kind==='More color'?type.degrees.filter((_,i)=>!current.includes(tones(bar.pitch,type)[i]))
          :bar.type.degrees.filter((_,i)=>!tones(bar.pitch,type).includes(current[i]))
        for(const notes of shapes.slice(0,2))branches.push({kind,bar:{...bar,type,notes},detail:(kind==='More color'?'Adds ':'Removes ')+degrees.join(', ')})
        if(++added===limit)break
      }
    }
    addColors(simpler,'Less color',2)
    addColors(richer,'More color',3)
    const otherShapes=getVoicings(bar.pitch,bar.type).filter(notes=>voicingKey(notes)!==voicingKey(bar.notes))
    const alternateBass=nearby(otherShapes.filter(notes=>!bar.notes.length||bass(notes)!==bass(bar.notes)))
    const sameBass=nearby(otherShapes.filter(notes=>bar.notes.length&&bass(notes)===bass(bar.notes)))
    for(const notes of alternateBass)branches.push({kind:'New voicing',bar:{...bar,notes},detail:'Different bass note'})
    for(const notes of sameBass)branches.push({kind:'New voicing',bar:{...bar,notes},detail:'Same bass, different fingering'})
    return branches
  })
}

export type FlowBranch={
  kind:'Add chord'|'Remove chord'|'Change color'|'Revoice'
  detail:string
  bars:SavedBar[]
}

export function progressionFlowOptions(bars:SavedBar[], tuning:number[], frets:number, key:string, edits:VariationBranch[][], filter=explorationFilter(bars)) {
  const results:FlowBranch[]=[]
  const tonic=rootPitch(key)
  const minor=bars.find(bar=>bar.pitch===tonic)?.type.degrees.includes('♭3')??false
  const getVoicings=voicingSearch(tuning,frets,filter)
  for(let afterIndex=0;afterIndex<bars.length;afterIndex++){
    const before=bars[afterIndex]
    const after=bars[(afterIndex+1)%bars.length]
    const candidates=[
      {pitch:pc(tonic+2),root:spell(key,2,'2'),type:chords[minor?2:1]},
      {pitch:pc(tonic+5),root:spell(key,5,'4'),type:chords[minor?1:0]},
      {pitch:pc(after.pitch+7),root:spell(after.root,7,'5'),type:chords[9]},
    ]
    for(const candidate of candidates){
      if(candidate.pitch===before.pitch||candidate.pitch===after.pitch)continue
      const positioned=before.position&&before.position===after.position?before:undefined
      const choices=withinSavedRange(getVoicings(candidate.pitch,candidate.type),positioned?.fretRange)
      for(const notes of nearbyShapes(choices,before.notes,after.notes)){
        results.push({
          kind:'Add chord',detail:'Insert '+label({...candidate,notes})+' after '+label(before),
          bars:[...bars.slice(0,afterIndex+1),{...candidate,notes,position:positioned?.position,fretRange:positioned?.fretRange},...bars.slice(afterIndex+1)],
        })
      }
    }
  }
  bars.forEach((bar,index)=>{
    const previous=bars[(index+bars.length-1)%bars.length].notes
    const next=bars[(index+1)%bars.length].notes
    if(bars.length>1&&handDistance(previous,next)<=Math.max(3,handDistance(previous,bar.notes),handDistance(bar.notes,next)))
      results.push({kind:'Remove chord',detail:'Drop '+label(bar)+' from bar '+(index+1),bars:bars.filter((_,i)=>i!==index)})
    for(const option of edits[index]??[]){
      const kind=option.kind==='New voicing'?'Revoice':'Change color'
      const detail=kind==='Revoice'?'Bar '+(index+1)+' · '+option.detail
        :'Bar '+(index+1)+' · '+label(bar)+' → '+label(option.bar)
      results.push({kind,detail,bars:bars.map((item,i)=>i===index?option.bar:item)})
    }
  })
  return results
}

export function pickProgressionBranches(options:FlowBranch[], random:()=>number=Math.random) {
  return (['Add chord','Remove chord','Change color','Revoice'] as const).flatMap(kind=>{
    const group=options.filter(option=>option.kind===kind)
    return group.length?[group[Math.floor(random()*group.length)]]:[]
  })
}
