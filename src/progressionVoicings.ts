import { noteKey, voicings, type Note } from './fretboard'
import { pc, tones, type Formula } from './theory'

export type VoicingFilter={
  fingering:'any'|'open'|'fretted'; threeNotes:boolean; strings:string
  neck:'any'|'low'|'middle'|'high'; spread:'any'|'compact'|'wide'
}
export const defaultVoicingFilter:VoicingFilter={fingering:'any',threeNotes:false,strings:'',neck:'any',spread:'any'}
export const voicingKey=(notes:Note[])=>notes.map(noteKey).join(',')
export const stringGroups=Array.from({length:6},(_,low)=>
  Array.from({length:6-low-1},(_,i)=>low+i+1).flatMap(middle=>
    Array.from({length:6-middle-1},(_,i)=>[low,middle,middle+i+1].join(',')))).flat()
export const stringGroupLabel=(key:string)=>key.split(',').map(n=>6-Number(n)).join('–')

export function progressionVoicings(tuning:number[], frets:number, root:number, type:Formula, filter:VoicingFilter) {
  const all=tones(root,type)
  const three=filter.threeNotes||!!filter.strings
  let variants=[all]
  if(three&&all.length>3){
    const fifth=type.degrees.indexOf('5')
    const seventh=type.degrees.findIndex(degree=>degree.endsWith('7'))
    const third=type.degrees.findIndex(degree=>degree==='3'||degree==='♭3'||degree==='4'||degree==='2')
    variants=all.length===4?[
      ...(fifth>=0?[all.filter((_,i)=>i!==fifth)]:[]),
      ...(seventh>=0?[all.slice(1)]:[]),
    ]:seventh>=0&&third>=0?[[all[third],all[seventh],all.at(-1)!]]:[]
  }
  return variants.flatMap(wanted=>voicings(tuning,frets,root,type,wanted,true)).filter(notes=>
    matchesNeck(notes,filter.neck) && matchesVoicingSpread(notes,filter.spread) &&
    (!three||notes.length===3) &&
    (!filter.strings||notes.map(note=>note.string).join(',')===filter.strings) &&
    (filter.fingering==='any'||(filter.fingering==='open')===notes.some(note=>note.fret===0)))
    .sort((a,b)=>Number(pc(Math.min(...b.map(n=>n.midi)))===root)-Number(pc(Math.min(...a.map(n=>n.midi)))===root))
}

export function voicingHandFret(notes:Note[]) {
  const frets=notes.filter(note=>note.fret>0).map(note=>note.fret)
  return frets.length?Math.min(...frets):1
}
const lowest=(notes:Note[])=>Math.min(...notes.map(n=>n.midi))
function matchesNeck(notes:Note[],neck:VoicingFilter['neck']) {
  const fret=voicingHandFret(notes)
  const region=fret<=5?'low':fret<=12?'middle':'high'
  return neck==='any'||neck===region
}
const pitchSpan=(notes:Note[])=>Math.max(...notes.map(note=>note.midi))-lowest(notes)
export function matchesVoicingSpread(notes:Note[],spread:VoicingFilter['spread']) {
  return spread==='any'||(spread==='compact')===(pitchSpan(notes)<=12)
}
export function chooseVoicingSpread(choices:Note[][],spread:VoicingFilter['spread']) {
  const exact=choices.filter(notes=>matchesVoicingSpread(notes,spread))
  if(exact.length||!choices.length)return {choices:exact,spreadFallback:false}
  const spans=choices.map(pitchSpan)
  const nearest=spread==='wide'?Math.max(...spans):Math.min(...spans)
  return {choices:choices.filter((_,i)=>Math.abs(spans[i]-nearest)<=2),spreadFallback:true}
}


function grip(notes:Note[]) {
  const fretted=notes.filter(note=>note.fret>0)
  if(!fretted.length)return {span:0,fingers:0}
  const span=Math.max(...fretted.map(n=>n.fret))-Math.min(...fretted.map(n=>n.fret))
  let fingers=0
  for(const fret of new Set(fretted.map(n=>n.fret))){
    const strings=fretted.filter(n=>n.fret===fret).map(n=>n.string).sort((a,b)=>a-b)
    fingers++
    for(let i=1;i<strings.length;i++){
      // A barre can cross a higher fretted note, but cannot cross a lower or open note.
      if(notes.some(n=>n.string>strings[i-1]&&n.string<strings[i]&&n.fret<fret))fingers++
    }
  }
  return {span,fingers}
}

export function isPlayableVoicing(notes:Note[]) {
  if(!notes.length)return false
  const {span,fingers}=grip(notes)
  return span<=3&&fingers<=4
}

export function voicingMovement(from:Note[], to:Note[]) {
  if(!from.length||!to.length)return 0
  const shift=Math.abs(voicingHandFret(from)-voicingHandFret(to))
  const sharedStrings=from.flatMap(a=>to.filter(b=>b.string===a.string).map(b=>Math.abs(b.fret-a.fret)))
  const fingerTravel=sharedStrings.reduce((sum,delta)=>sum+Math.min(delta,5),0)/Math.max(1,sharedStrings.length)
  const changedStrings=Math.max(from.length,to.length)-sharedStrings.length
  return shift*2+(shift>3?60+Math.max(0,shift-3)*4:0)+fingerTravel*.6+changedStrings*.7+Math.abs(lowest(from)-lowest(to))*.15
}

export function nearbyProgressionVoicings(
  bars:{notes:Note[];choices:Note[][]}[], loop=false, random:()=>number=Math.random,
) {
  if(!bars.length)return []
  const playable=bars.map(bar=>bar.choices.filter(isPlayableVoicing))
  const startingFrets=[...new Set((playable.find(choices=>choices.length)??[]).map(voicingHandFret))].sort((a,b)=>a-b)
  const targetFret=startingFrets[Math.floor(random()*startingFrets.length)]??1
  const options=bars.map(({notes},index)=>{
    const nearby=playable[index].map(candidate=>{
      const {span,fingers}=grip(candidate)
      const distance=Math.abs(targetFret-voicingHandFret(candidate))
      return {notes:candidate,cost:distance*.8+span*.23+fingers*.13+random()*.9}
    }).sort((a,b)=>a.cost-b.cost)
    const shortlist=nearby.slice(0,24)
    const represented=new Set(shortlist.map(candidate=>voicingHandFret(candidate.notes)))
    for(const candidate of nearby){
      const fret=voicingHandFret(candidate.notes)
      if(!represented.has(fret)){shortlist.push(candidate);represented.add(fret)}
    }
    return shortlist.length?shortlist:[{notes,cost:0}]
  })
  const transitions=options.slice(1).map((next,i)=>next.map(candidate=>
    options[i].map(previous=>voicingMovement(previous.notes,candidate.notes))))
  let bestNotes:Note[][]=[]
  let bestCost=Infinity
  // With looping enabled, choose the opening grip with the return transition in mind too.
  const starts=loop&&bars.length>1?options[0].map((_,index)=>index):[-1]
  for(const start of starts){
    let costs=options[0].map((candidate,i)=>start<0||i===start?candidate.cost:Infinity)
    const back:number[][]=[]
    for(let i=1;i<options.length;i++){
      const previous=costs
      const indices:number[]=[]
      costs=options[i].map((candidate,index)=>{
        const steps=transitions[i-1][index]
        let best=0
        for(let j=1;j<previous.length;j++)if(previous[j]+steps[j]<previous[best]+steps[best])best=j
        indices.push(best)
        return candidate.cost+previous[best]+steps[best]
      })
      back.push(indices)
    }
    for(let i=0;i<costs.length;i++){
      const last=options.at(-1)![i].notes
      const cost=costs[i]+(start<0?0:voicingMovement(last,options[0][start].notes))
      if(cost>=bestCost)continue
      bestCost=cost
      let index=i
      bestNotes=Array.from({length:options.length},(_,offset)=>{
        const step=options.length-offset-1
        const notes=options[step][index].notes
        index=back[step-1]?.[index]??0
        return notes
      }).reverse()
    }
  }
  return bestNotes
}
