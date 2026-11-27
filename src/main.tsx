import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Board, type Layers } from './Board'
import { ProgressionExplorer } from './ProgressionExplorer'
import { FretboardExplanation } from './FretboardExplanation'
import { Controls, ProgressionCard } from './Controls'
import { GuitarAudio } from './audio'
import { fretboard, noteKey, tunings, voicings, type Note } from './fretboard'
import { closestScalePosition, pentatonicPositions, scalePositionNotes, usesMinorCore, type Position } from './geometry'
import { positionChordShapes } from './practice'
import { progressionChords, progressionPlayback, progressions, type ProgressionPlayback } from './progressions'
import { chooseVoicingSpread, defaultVoicingFilter, isPlayableVoicing, nearbyProgressionVoicings, progressionVoicings, voicingKey } from './progressionVoicings'
import { chords, chordsInScale, containingScales, detect, inversion, pc, pitchName, rootPitch, scales, spelled, tones, type Formula } from './theory'
import { decodeSavedProgressions, savedProgressionStorage, type SavedBar, type SavedProgression } from './savedProgressions'
import './style.css'

const tuning=tunings.Standard
const frets=22
const neck=fretboard(tuning,frets)
const layers:Layers={names:true,degrees:true,roots:true,square:true,rectangle:true,chord:true,selected:true,bounds:false}
const keys=(notes:Note[])=>new Set(notes.map(noteKey))
const positionKey=(p:Position)=>p.number+':'+p.anchor
const emptyMarks=new Map<string,number[]>()
const inPosition=(position:Position)=>{
  const frets=position.rows.flatMap(row=>row.notes.map(note=>note.fret))
  const first=Math.min(...frets),last=Math.max(...frets)
  return neck.filter(note=>note.fret>=first&&note.fret<=last)
}
type Chord={pitch:number; label:string; type:Formula; missing:number[]}
type ProgressionEdits=Record<string,{position:string;voicing:string}>
const progressionStorage='fretlab-progression-voicings'
function readProgressionEdits():ProgressionEdits {
  try {
    const saved:unknown=JSON.parse(localStorage.getItem(progressionStorage)??'{}')
    if(!saved||typeof saved!=='object'||Array.isArray(saved))return {}
    return Object.fromEntries(Object.entries(saved).filter(([,edit])=>typeof edit?.position==='string'&&typeof edit?.voicing==='string'))
  }catch{return {}}
}

function App() {
  const [root,setRoot]=useState('')
  const [scaleIndex,setScaleIndex]=useState(0)
  const [scaleOn,setScaleOn]=useState(false)
  const [chordOn,setChordOn]=useState(false)
  const [wholeChord,setWholeChord]=useState(false)
  const [bassChoice,setBassChoice]=useState<number>()
  const [voiceIndex,setVoiceIndex]=useState(0)
  const [position,setPosition]=useState('')
  const [selected,setSelected]=useState<Note[]>([])
  const [chord,setChord]=useState<Chord>()
  const [chordDegree,setChordDegree]=useState<number>()
  const [progressionOn,setProgressionOn]=useState(false)
  const [recording,setRecording]=useState(false)
  const [recordSelected,setRecordSelected]=useState<Note[]>([])
  const [recordedBars,setRecordedBars]=useState<SavedBar[]>([])
  const [recorded,setRecorded]=useState<SavedProgression>()
  const [loadedSaved,setLoadedSaved]=useState<SavedProgression>()
  const [preset,setPreset]=useState(0)
  const [progressionTempo,setProgressionTempo]=useState(96)
  const [progressionMode,setProgressionMode]=useState<ProgressionPlayback>('chords')
  const [progressionLoop,setProgressionLoop]=useState(true)
  const [savedProgressions,setSavedProgressions]=useState(()=>{
    try{return decodeSavedProgressions(localStorage.getItem(savedProgressionStorage)??'[]')}catch{return []}
  })
  const [newlySaved,setNewlySaved]=useState<string>()
  const [savedPlayback,setSavedPlayback]=useState<{id:string;bar:number}>()
  const savedPlaybackId=useRef<string|undefined>(undefined)
  const [bar,setBar]=useState(0)
  const [editingBar,setEditingBar]=useState<number>()
  const [voicingFilter,setVoicingFilter]=useState(defaultVoicingFilter)
  const [progressionEdits,setProgressionEdits]=useState<ProgressionEdits>(readProgressionEdits)
  const [progressionPlaying,setProgressionPlaying]=useState(false)
  const [playing,setPlaying]=useState<Note[]>([])
  const [exploreSource,setExploreSource]=useState<SavedProgression>()
  const [exploreBar,setExploreBar]=useState<number>()
  const [explorePlaying,setExplorePlaying]=useState(false)
  const exploreTransport=useRef(false)
  const [audio]=useState(()=>new GuitarAudio((notes,state,marker)=>{
    setPlaying(notes)
    if(state==='stopped'){
      setProgressionPlaying(false);savedPlaybackId.current=undefined;setSavedPlayback(undefined)
      exploreTransport.current=false;setExplorePlaying(false);setExploreBar(undefined)
    }
    if(marker!==undefined){
      const id=savedPlaybackId.current
      if(exploreTransport.current)setExploreBar(marker)
      else if(id)setSavedPlayback({id,bar:marker})
      else{setBar(marker);setProgressionPlaying(true)}
    }
  }))
  useEffect(()=>()=>audio.stop(),[audio])
  useEffect(()=>{
    try{localStorage.setItem(savedProgressionStorage,JSON.stringify(savedProgressions))}catch{/* Keep saved cards in memory if storage is unavailable. */}
  },[savedProgressions])
  useEffect(()=>{
    try{localStorage.setItem(progressionStorage,JSON.stringify(progressionEdits))}catch{/* Keep edits in memory if storage is unavailable. */}
  },[progressionEdits])

  const tonic=rootPitch(root || 'A')
  const scale=scales[scaleIndex]
  const pitches=useMemo(()=>tones(tonic,scale),[tonic,scale])
  const scaleNames=spelled(root||'A',scale)
  const name=(pitch:number)=>pitchName(pitch,root.includes('♭'))
  const minor=usesMinorCore(scale)
  const core=useMemo(()=>tones(tonic,scales[minor?0:1]),[tonic,minor])
  const positions=useMemo(()=>pentatonicPositions(tuning,frets,tonic,minor),[tonic,minor])
  const firstPosition=positions.find(p=>p.number===1&&p.rows.every(row=>row.notes.every(n=>n.fret>=0&&n.fret<=frets)))??positions[0]
  const currentPosition=positions.find(p=>positionKey(p)===position)??firstPosition
  const activePositions=useMemo(()=>position==='all'?positions:[currentPosition],[position,positions,currentPosition])
  const visibleNotes=position==='all'?neck.filter(n=>pitches.includes(pc(n.midi))):scalePositionNotes(currentPosition,neck,pitches,core)

  const selectedNotes=recording?recordSelected:selected
  const selectedPitches=[...new Set(selectedNotes.map(n=>pc(n.midi)))]
  const detected=detect(selectedNotes.map(n=>n.midi))
  const complete=detected.filter(result=>!result.missing.length)
  const chordMatches=complete.length?complete:detected
  const scaleMatches=selectedPitches.length<2?[]:containingScales(selectedPitches).sort((a,b)=>a.type.degrees.length-b.type.degrees.length)
  const within=useMemo(()=>chordsInScale(pitches),[pitches])
  const degrees=pitches.map((pitch,index)=>{
    const stacked=[pitch,pitches[(index+2)%pitches.length],pitches[(index+4)%pitches.length]]
    const inScale=within.filter(item=>item.root===pitch&&!item.missing.length).sort((a,b)=>{
      const rank=(item:typeof a)=>pitches.length===7&&item.present.length===3&&stacked.every(n=>item.present.includes(n))?0
        :item.present.length===3?1:item.present.length>3?2:3
      return rank(a)-rank(b)
    })
    const otherTypes=chords.filter(type=>!inScale.some(item=>item.type===type))
    return [...inScale.map(item=>({...item,inScale:true})),...otherTypes.map(type=>({root:pitch,type,inScale:false}))]
  })
  const currentName=recorded?.name??progressions[preset].name
  const currentSummary=recorded?.summary??progressions[preset].summary
  const savedSource=loadedSaved??recorded
  const originalFilter=savedSource?.filter??defaultVoicingFilter
  const keepOriginal=savedSource&&voicingFilter.fingering===originalFilter.fingering&&voicingFilter.neck===originalFilter.neck&&
    voicingFilter.strings===originalFilter.strings&&voicingFilter.threeNotes===originalFilter.threeNotes&&voicingFilter.spread===originalFilter.spread
  const progressionKey=(index:number)=>root+':'+(savedSource?.id??preset)+':'+index
  const {spread:progressionSpread,...baseFilter}=voicingFilter
  const bars=useMemo(()=>{
    if(!progressionOn||!root)return []
    const cached=new Map<string,Note[][]>()
    const presetBars=progressionChords(root,preset)
    const source=savedSource
      ?savedSource.bars.map((item,i)=>({...item,numeral:recorded?'':presetBars[i]?.numeral??''}))
      :presetBars
    return source.map(item=>{
      const key=item.pitch+':'+item.type.label
      if(!cached.has(key))cached.set(key,progressionVoicings(tuning,frets,item.pitch,item.type,{...baseFilter,spread:'any'}))
      const choices=cached.get(key)!
      const original='notes' in item?item.notes as Note[]:undefined
      const useOriginal=original&&original.length&&keepOriginal
      return {...item,original:useOriginal?original:undefined,choices:useOriginal?[original,...choices.filter(notes=>voicingKey(notes)!==voicingKey(original))]:choices}
    })
  },[root,preset,progressionOn,recorded,savedSource,keepOriginal,baseFilter.fingering,baseFilter.neck,baseFilter.strings,baseFilter.threeNotes])
  const plannedBars=bars.map((item,index)=>{
    const edit=progressionEdits[progressionKey(index)]
    const region=positions.find(p=>positionKey(p)===(edit?.position??savedSource?.bars[index]?.position))
    const allowed=region?keys(inPosition(region)):undefined
    const scoped=allowed?item.choices.filter(notes=>notes.every(n=>allowed.has(noteKey(n)))):item.choices
    const {choices,spreadFallback}=chooseVoicingSpread(scoped,progressionSpread)
    const original=item.original&&scoped.includes(item.original)?item.original:undefined
    const effective=original&&!choices.includes(original)?[original,...choices]:choices
    const notes=effective.find(notes=>voicingKey(notes)===edit?.voicing)??original??effective[0]??[]
    const fretsInRegion=region?inPosition(region).map(note=>note.fret):[]
    const fretRange:[number,number]|undefined=fretsInRegion.length?[Math.min(...fretsInRegion),Math.max(...fretsInRegion)]:undefined
    return {...item,choices:effective,notes,spreadFallback,position:region?positionKey(region):'all',allowed,region,fretRange}
  })
  const saveBar=(index:number,position:string,notes:Note[])=>{
    setProgressionEdits(previous=>({...previous,[progressionKey(index)]:{position,voicing:voicingKey(notes)}}))
  }
  const chooseProgressionPosition=(value:string)=>{
    audio.stop()
    saveBar(bar,value,activeBar.notes)
  }
  const randomizeChord=()=>{
    const previous=plannedBars[bar-1]??(progressionLoop?plannedBars.at(-1):undefined)
    const next=plannedBars[bar+1]??(progressionLoop?plannedBars[0]:undefined)
    const alternatives=activeBar.choices.filter(notes=>notes!==activeBar.notes&&isPlayableVoicing(notes))
    if(!alternatives.length)return
    const before=previous?[{notes:previous.notes,choices:[previous.notes]}]:[]
    const after=next?[{notes:next.notes,choices:[next.notes]}]:[]
    const choices=nearbyProgressionVoicings([...before,{notes:activeBar.notes,choices:alternatives},...after])
    audio.stop()
    saveBar(bar,activeBar.position,choices[before.length])
  }
  const randomizeProgression=()=>{
    audio.stop()
    const changes:ProgressionEdits={}
    nearbyProgressionVoicings(plannedBars,progressionLoop).forEach((notes,index)=>{
      if(voicingKey(notes)!==voicingKey(plannedBars[index].notes))
        changes[progressionKey(index)]={position:plannedBars[index].position,voicing:voicingKey(notes)}
    })
    setProgressionEdits(previous=>({...previous,...changes}))
  }
  const activeBar=plannedBars[bar]
  const playingSnapshot=savedProgressions.find(item=>item.id===savedPlayback?.id)
  const savedBar=savedPlayback?playingSnapshot?.bars[savedPlayback.bar]:undefined
  const shownBars=playingSnapshot
    ?playingSnapshot.bars.map((item,index)=>({...item,numeral:plannedBars[index]?.numeral??''}))
    :plannedBars
  const shownBar=savedPlayback?.bar??bar
  const playingProgression=progressionPlaying||!!savedPlayback
  const editingProgression=!!activeBar&&editingBar===bar&&!progressionPlaying&&!savedPlayback
  const editableChord:Chord|undefined=editingProgression?{...activeBar,label:activeBar.root,missing:[]}:chord
  const chordFitsScale=!chord||tones(chord.pitch,chord.type).filter(p=>!chord.missing.includes(p)).every(p=>pitches.includes(p))
  const chordVoicings=useMemo(()=>{
    if(!chord)return []
    const wanted=tones(chord.pitch,chord.type).filter(p=>!chord.missing.includes(p))
    const regions=activePositions.map(p=>({label:positionKey(p),notes:chordFitsScale?scalePositionNotes(p,neck,pitches,core):inPosition(p)}))
    const find=(notes:number[])=>wholeChord?voicings(tuning,frets,chord.pitch,chord.type,notes,true)
      :positionChordShapes(regions,notes,chord.pitch,true)
    const full=find(wanted)
    if(full.length||wanted.length<5)return full
    const fifth=chord.type.degrees.indexOf('5')
    return fifth<0?[]:find(wanted.filter(p=>p!==pc(chord.pitch+chord.type.semitones[fifth])))
  },[chord,chordFitsScale,wholeChord,activePositions,pitches,core])
  const availableVoicings=editingProgression?activeBar.choices:chordVoicings
  const inversionChoices=editableChord?tones(editableChord.pitch,editableChord.type).map((pitch,index)=>({
    pitch, label:inversion(index), bass:spelled(editableChord.label,editableChord.type)[index]+' bass',
    voices:availableVoicings.filter(notes=>pc(Math.min(...notes.map(note=>note.midi)))===pitch)
  })):[]
  const activeInversion=inversionChoices.find(item=>editingProgression
    ?item.voices.includes(activeBar.notes)
    :item.pitch===bassChoice&&item.voices.length)
    ??inversionChoices.find(item=>item.voices.length)
  const chordVoicing=editingProgression?activeBar.notes:activeInversion?.voices[voiceIndex]??activeInversion?.voices[0]??[]
  const resetVoicing=()=>{setBassChoice(undefined);setVoiceIndex(0)}

  const showScale=scaleOn&&!savedBar&&!recording
  const showChord=chordOn&&!progressionOn&&!recording
  const progressionScope=savedBar?keys(savedBar.notes):activeBar?.allowed
  const displayedPositions=activeBar?.region?[activeBar.region]:activePositions
  const displayedScaleNotes=activeBar?.region?scalePositionNotes(activeBar.region,neck,pitches,core):visibleNotes
  const overlayChord=savedBar??activeBar??(showChord?chord:undefined)
  const shownVoicing=savedBar?.notes??(editingProgression?chordVoicing:activeBar?.notes??(showChord?chordVoicing:[]))
  const chordDegrees=new Map<number,string>()
  if(overlayChord)tones(overlayChord.pitch,overlayChord.type).forEach((pitch,i)=>{
    if(savedBar||activeBar||!chord?.missing.includes(pitch))
      chordDegrees.set(pitch,overlayChord.type.degrees[i])
  })
  const clearChord=()=>{setChord(undefined);setChordDegree(undefined);resetVoicing()}
  const pickRoot=(value:string)=>{
    audio.stop();setRoot(value);setLoadedSaved(undefined);setPosition('');clearChord();setBar(0);setEditingBar(undefined)
  }
  const pickScale=(index:number)=>{
    audio.stop();setScaleIndex(index);setPosition('');clearChord()
  }
  const pickScaleMatch=(index:number)=>{
    const item=scaleMatches[index]
    const minor=usesMinorCore(item.type)
    const candidates=pentatonicPositions(tuning,frets,item.root,minor)
    const nearest=closestScalePosition(candidates,neck,tones(item.root,item.type),tones(item.root,scales[minor?0:1]),selected)
    audio.stop()
    setRoot(name(item.root));setScaleIndex(item.index);setPosition(nearest?positionKey(nearest):'')
    clearChord();setProgressionOn(false);setScaleOn(true)
  }
  const pickChordMatch=(index:number)=>{
    const match=chordMatches[index]
    audio.stop()
    if(recording){
      const notes=[...recordSelected].sort((a,b)=>a.string-b.string)
      setRecordedBars(previous=>[...previous,{root:name(match.root),pitch:match.root,type:match.type,notes}])
      setRecordSelected([])
      void audio.play([{notes,at:0,duration:.75}],.85,false)
      return
    }
    if(!root)setRoot(name(match.root))
    resetVoicing()
    setChord({pitch:match.root,label:name(match.root),type:match.type,missing:match.missing})
    setChordDegree(undefined);setProgressionOn(false);setChordOn(true)
  }
  const pickDegree=(index:number,variant=0)=>{
    const item=degrees[index]?.[variant]
    if(!item)return
    audio.stop()
    const label=scaleNames[index]
    resetVoicing()
    setChord({pitch:item.root,label,type:item.type,missing:[]})
    setChordDegree(index)
  }
  const playScale=()=>{
    const ordered=[...visibleNotes].sort((a,b)=>a.midi-b.midi)
    const start=ordered.find(n=>pc(n.midi)===tonic)?.midi??ordered[0]?.midi
    const notes=ordered.filter((n,i)=>n.midi>=start&&n.midi<=start+12&&n.midi!==ordered[i-1]?.midi)
    if(notes.length)void audio.play(notes.map((n,i)=>({notes:[n],at:i*.38,duration:.35})),notes.length*.38,false)
  }
  const currentSnapshot=():SavedProgression=>({
    id:crypto.randomUUID(),name:currentName,summary:currentSummary,recorded:!!recorded,root,filter:playingSnapshot?.filter??voicingFilter,
    tempo:progressionTempo,mode:progressionMode,scaleIndex,loop:progressionLoop,
    bars:shownBars.map((item,index)=>({root:item.root,pitch:item.pitch,type:item.type,notes:item.notes,
      position:playingSnapshot?.bars[index]?.position??plannedBars[index]?.position,
      fretRange:playingSnapshot?.bars[index]?.fretRange??plannedBars[index]?.fretRange,
    })),
  })
  const saveCard=(snapshot:SavedProgression)=>{
    setSavedProgressions(previous=>[snapshot,...previous]);setNewlySaved(snapshot.id)
  }
  const saveProgression=()=>saveCard(currentSnapshot())
  const openExplorer=(source:SavedProgression)=>{
    audio.stop();setExploreSource(source)
  }
  const playExploreVariation=(bars:SavedBar[],restart=false)=>{
    if(explorePlaying&&!restart){audio.stop();return}
    if(!exploreSource)return
    const {steps,duration}=progressionPlayback(bars,exploreSource.tempo,exploreSource.mode)
    void audio.play(steps,duration,exploreSource.loop??progressionLoop)
    exploreTransport.current=true
    setExplorePlaying(true);setExploreBar(0)
  }
  const previewExploreBar=(item:SavedBar,index:number)=>{
    if(item.notes.length)void audio.play([{notes:item.notes,at:0,duration:.8,marker:index}],.9,false)
    else audio.stop()
    exploreTransport.current=!!item.notes.length
    setExploreBar(index)
  }
  const saveRecording=()=>{
    if(!recordedBars.length)return
    audio.stop()
    const snapshot:SavedProgression={
      id:crypto.randomUUID(),name:'Recorded progression '+(savedProgressions.filter(item=>item.recorded).length+1),
      root:root||recordedBars[0].root,summary:recordedBars.map(item=>item.root+item.type.suffix).join(' · '),
      recorded:true,tempo:progressionTempo,mode:progressionMode,scaleIndex,loop:progressionLoop,filter:defaultVoicingFilter,bars:recordedBars,
    }
    saveCard(snapshot)
    setRecorded(snapshot);setLoadedSaved(snapshot);setRoot(snapshot.root);setVoicingFilter(defaultVoicingFilter)
    setBar(0);setEditingBar(undefined);setProgressionOn(true);setRecording(false)
    setRecordedBars([]);setRecordSelected([])
  }
  const toggleRecording=()=>{
    audio.stop()
    setRecording(!recording)
    if(!recording){setProgressionOn(false);setEditingBar(undefined)}
  }
  const deleteSaved=(id:string)=>{
    if(savedPlaybackId.current===id)audio.stop()
    const remaining=savedProgressions.filter(item=>item.id!==id)
    try{localStorage.setItem(savedProgressionStorage,JSON.stringify(remaining))}catch{/* The card is still removed for this session. */}
    setSavedProgressions(remaining)
    setNewlySaved(previous=>previous===id?undefined:previous)
  }
  const openSaved=(saved:SavedProgression,index?:number)=>{
    audio.stop()
    if(root!==saved.root)pickRoot(saved.root)
    const savedPreset=progressions.findIndex(item=>item.name===saved.name)
    if(savedPreset>=0)setPreset(savedPreset)
    setLoadedSaved(saved)
    setRecorded(saved.recorded?saved:undefined)
    setRecording(false);setProgressionOn(true)
    setBar(index??0);setEditingBar(index)
    setProgressionTempo(saved.tempo);setProgressionMode(saved.mode);setProgressionLoop(saved.loop??true)
    setVoicingFilter(saved.filter??defaultVoicingFilter)
    if(saved.scaleIndex!==undefined)setScaleIndex(saved.scaleIndex)
  }
  const playSaved=(id:string)=>{
    if(savedPlaybackId.current===id){audio.stop();return}
    const saved=savedProgressions.find(item=>item.id===id)
    if(!saved)return
    openSaved(saved)
    const {steps,duration}=progressionPlayback(saved.bars,saved.tempo,saved.mode)
    void audio.play(steps,duration,saved.loop??true)
    savedPlaybackId.current=id
    setSavedPlayback({id,bar:0})
  }
  const playProgression=()=>{
    if(playingProgression){audio.stop();return}
    const {steps,duration}=progressionPlayback(plannedBars,progressionTempo,progressionMode)
    setBar(0)
    void audio.play(steps,duration,progressionLoop)
  }

  const hasCards=progressionOn||savedProgressions.length>0
  return <main className={'simple-app'+(hasCards?' has-progression-cards':'')}>
    <header className="simple-header"><h1>Fretlab</h1></header>
    {hasCards&&<aside className="progression-card-stack" aria-label="Progression cards">
      {progressionOn&&<ProgressionCard name={currentName}
        caption="Current progression" playing={playingProgression} active={shownBar}
        bars={shownBars.map(item=>({label:item.root+item.type.suffix,notes:item.notes}))}
        ready={shownBars.some(item=>item.notes.length>0)} onPlay={playProgression} onSave={saveProgression} onExplore={()=>openExplorer(currentSnapshot())}/>}
      {savedProgressions.map(item=><ProgressionCard key={item.id} name={item.name}
        caption="Saved progression" playing={savedPlayback?.id===item.id}
        active={savedPlayback?.id===item.id?savedPlayback.bar:loadedSaved?.id===item.id?bar:undefined}
        bars={item.bars.map(bar=>({label:bar.root+bar.type.suffix,notes:bar.notes}))}
        ready={item.bars.some(bar=>bar.notes.length>0)} entering={newlySaved===item.id} onPlay={()=>playSaved(item.id)} onSelect={index=>openSaved(item,index)} onExplore={()=>openExplorer(item)} onDelete={()=>deleteSaved(item.id)}/>)}
    </aside>}
    <div className="instrument-workspace">
    <section className="surface board-panel" aria-label="Fretboard">
      <Board tuning={tuning} frets={frets} root={tonic}
        positions={showScale?displayedPositions:[]} neighbors={[]} degreeMap={new Map(pitches.map((p,i)=>[p,scale.degrees[i]]))}
        names={new Map(savedBar?tones(savedBar.pitch,savedBar.type).map((p,i)=>[p,spelled(savedBar.root,savedBar.type)[i]]):pitches.map((p,i)=>[p,scaleNames[i]]))} layers={layers}
        detectionRoot={-1} selected={keys(selectedNotes)} playing={keys(playing)}
        chordDegrees={chordDegrees}
        voiced={keys(shownVoicing)} phraseMarks={emptyMarks} allowedChord={progressionScope??(showChord&&!wholeChord?keys(chordFitsScale?visibleNotes:activePositions.flatMap(inPosition)):undefined)}
        allowedScale={showScale?keys(displayedScaleNotes):new Set()}
        onNote={note=>{
          void audio.preview(note.midi)
          const toggle=(previous:Note[])=>previous.some(n=>noteKey(n)===noteKey(note))
            ?previous.filter(n=>noteKey(n)!==noteKey(note)):[...previous.filter(n=>!recording||n.string!==note.string),note]
          if(recording)setRecordSelected(toggle)
          else setSelected(toggle)
        }}/>
    </section>
    <FretboardExplanation
      selected={selectedNotes}
      scale={showScale?{root,type:scale,position:displayedPositions.length===1?'position '+displayedPositions[0].number:'all positions'}:undefined}
      chord={overlayChord?{root:savedBar?.root??activeBar?.root??chord!.label,pitch:overlayChord.pitch,type:overlayChord.type,notes:shownVoicing}:undefined}
      progression={progressionOn?{name:playingSnapshot?.name??currentName,key:playingSnapshot?.root??root,bar:shownBar,bars:shownBars,loop:progressionLoop}:undefined}/>
    <Controls root={root} onRoot={pickRoot} scaleIndex={scaleIndex} onScale={pickScale}
      scaleOn={scaleOn} chordOn={chordOn} wholeChord={wholeChord}
      onWholeChord={()=>{audio.stop();resetVoicing();setWholeChord(!wholeChord)}}
      onScaleOverlay={()=>{audio.stop();setRecording(false);setScaleOn(progressionOn||!scaleOn);setProgressionOn(false)}}
      onChordOverlay={()=>{
        audio.stop()
        setRecording(false)
        const enabled=progressionOn||!chordOn
        if(enabled&&!chord)pickDegree(degrees.findIndex(choices=>choices.length>0))
        setChordOn(enabled);setProgressionOn(false)
      }}
      positions={[...positions].sort((a,b)=>a.anchor-b.anchor).map(p=>{
        const notes=p.rows.flatMap(row=>row.notes).filter(n=>n.fret>=0&&n.fret<=frets)
        const low=Math.min(...notes.map(n=>n.fret)),high=Math.max(...notes.map(n=>n.fret))
        return {key:positionKey(p),label:'Position '+p.number+' · frets '+low+'–'+high}
      }).concat({key:'all',label:'All positions'})}
      position={editingProgression?activeBar.position:position||positionKey(currentPosition)}
      onPosition={value=>{if(editingProgression)chooseProgressionPosition(value);else{audio.stop();resetVoicing();setPosition(value)}}}
      canRandomize={editingProgression&&activeBar.choices.some(notes=>notes!==activeBar.notes&&isPlayableVoicing(notes))} onRandomize={randomizeChord}
      extraNotes={pitches.length>core.length} onPlayScale={playScale}
      degrees={degrees.map((choices,i)=>choices.length
        ?choices.map(item=>({key:item.type.label,label:scaleNames[i]+item.type.suffix,detail:scale.degrees[i],inScale:item.inScale,typeName:item.type.label}))
        :[{key:'',label:scaleNames[i],detail:scale.degrees[i]}])}
      activeChord={chord?.type.label??''} chordLabel={editableChord?editableChord.label+editableChord.type.suffix:''} editingProgression={editingProgression} chordDegree={chordDegree} onDegree={pickDegree}
      inversions={inversionChoices.map(item=>({key:String(item.pitch),label:item.label,detail:item.bass,count:item.voices.length,available:item.voices.length>0}))}
      inversion={activeInversion?String(activeInversion.pitch):''}
      onInversion={value=>{
        audio.stop()
        if(editingProgression){
          const next=inversionChoices.find(item=>item.pitch===Number(value))?.voices[0]
          if(next)saveBar(bar,activeBar.position,next)
        }else{setBassChoice(Number(value));setVoiceIndex(0)}
      }}
      voicings={activeInversion?.voices.map(notes=>tuning.map((_,string)=>notes.find(n=>n.string===string)?.fret??'×').join(' '))??[]}
      voicingIndex={activeInversion?.voices.indexOf(chordVoicing)??0}
      onVoicing={index=>{
        audio.stop()
        if(editingProgression){
          const next=activeInversion?.voices[index]
          if(next)saveBar(bar,activeBar.position,next)
        }else setVoiceIndex(index)
      }}
      omittedDegrees={chordVoicing.length?[...chordDegrees].filter(([pitch])=>!chordVoicing.some(n=>pc(n.midi)===pitch)).map(([,degree])=>degree):[]}
      canPlayChord={chordVoicing.length>0} onPlayChord={()=>void audio.play([{notes:chordVoicing,at:0,duration:.9}],1,false)}
      selectedCount={selectedNotes.length} onClear={()=>recording?setRecordSelected([]):setSelected([])}
      onToggleRecording={toggleRecording}
      recording={recording?{
        bars:recordedBars.map(item=>({label:item.root+item.type.suffix,notes:item.notes})),
        onUndo:()=>{audio.stop();setRecordedBars(previous=>previous.slice(0,-1))},onSave:saveRecording
      }:undefined}
      chordMatches={chordMatches.map(item=>({
        key:item.root+':'+item.type.label,label:name(item.root)+item.type.suffix+(item.bassIndex>0?'/'+name(item.bass):'')+(item.missing.length?' · partial':'')
      }))}
      scaleMatches={scaleMatches.map(item=>({key:item.root+':'+item.index,label:name(item.root)+' '+item.type.label.toLowerCase()}))}
      onChordMatch={pickChordMatch} onScaleMatch={pickScaleMatch}
      onProgression={()=>{audio.stop();setRecording(false);setBar(0);setEditingBar(undefined);setProgressionOn(!progressionOn)}}
      progression={progressionOn?{
        options:[
          ...progressions.map(p=>({key:p.name,label:p.name,category:p.category,detail:p.summary})),
          ...(recorded?[{key:recorded.id,label:recorded.name,category:'Recorded' as const,detail:recorded.summary}]:[]),
        ],preset:recorded?progressions.length:preset,active:shownBar,savedSelection:savedPlayback?.id,
        tempo:progressionTempo,loop:progressionLoop,mode:progressionMode,playing:playingProgression,onPlay:playProgression,
        filter:voicingFilter,onFilter:filter=>{audio.stop();setVoicingFilter(filter)},
        missingVoicings:plannedBars.filter(item=>!item.notes.length).length,spreadFallbacks:plannedBars.filter(item=>item.spreadFallback).length,
        onMode:mode=>{if(mode!==progressionMode){audio.stop();setProgressionMode(mode)}},
        canRandomize:plannedBars.some(item=>item.choices.some(notes=>notes!==item.notes&&isPlayableVoicing(notes))),onRandomize:randomizeProgression,
        onTempo:tempo=>{audio.stop();setProgressionTempo(tempo)},
        onLoop:()=>{setProgressionLoop(!progressionLoop);if(progressionPlaying||savedPlayback)audio.setLoop(!progressionLoop)},
        bars:shownBars.map((item,i)=>({key:String(i),label:item.root+item.type.suffix,detail:item.numeral,notes:item.notes})),
        onPreset:index=>{if(index>=progressions.length)return;audio.stop();setRecorded(undefined);setLoadedSaved(undefined);setPreset(index);setBar(0);setEditingBar(undefined)},
        onBar:index=>{
          audio.stop();setBar(index);setEditingBar(index);resetVoicing()
          const notes=shownBars[index]?.notes
          if(notes?.length)void audio.play([{notes,at:0,duration:.75}],.85,false)
        }
      }:undefined}/>
    </div>
    {exploreSource&&<ProgressionExplorer source={exploreSource} tuning={tuning} frets={frets}
      activeBar={exploreBar} playing={explorePlaying} onPreview={previewExploreBar} onPlay={playExploreVariation}
      onSave={bars=>saveCard({...exploreSource,id:crypto.randomUUID(),name:exploreSource.name+' · variation',recorded:true,
        summary:bars.map(item=>item.root+item.type.suffix).join(' · '),bars})}
      onClose={()=>{audio.stop();setExploreSource(undefined)}}/>}
  </main>
}

createRoot(document.getElementById('root')!).render(<App/>)
