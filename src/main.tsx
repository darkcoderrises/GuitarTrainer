import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Board, type Layers } from './Board'
import { GuitarAudio, type Step } from './audio'
import { fretboard, noteAt, noteKey, tunings, voicings, type Note } from './fretboard'
import { pentatonicPositions } from './geometry'
import { chords, chordsInScale, containingScales, detect, intervalName, inversion, octave, pc, pitchName, rootPitch, roots, scales, spelled, tones, type Formula } from './theory'
import './style.css'

function Select({label,value,onChange,children}: {label:string;value:string|number;onChange:(value:string)=>void;children:ReactNode}) {
  return <label className="field"><span>{label}</span><select value={value} onChange={e=>onChange(e.target.value)}>{children}</select></label>
}
const initialLayers: Layers = {names:true,degrees:true,roots:true,square:true,rectangle:true,chord:true,selected:true,bounds:false}
const labels: Record<keyof Layers,string> = {names:'Note names',degrees:'Scale degrees',roots:'Roots',square:'Square',rectangle:'Rectangle',chord:'Chord tones',selected:'Selected notes',bounds:'Position boundaries'}
const modes = ['Full','Pattern','Practice'] as const
const tabs = ['Selection','Scale','Chords','Theory'] as const
type ChordChoice = {root:string;type:Formula;missing:number[]}
type Action = 'Notes'|'Chord'|'Arpeggio'|'Scale'

function App() {
  const [root,setRoot] = useState('A')
  const [scaleIndex,setScale] = useState(0)
  const [tuningName,setTuning] = useState<keyof typeof tunings>('Standard')
  const [frets,setFrets] = useState(22)
  const [position,setPosition] = useState(0)
  const [mode,setMode] = useState<typeof modes[number]>('Full')
  const [layers,setLayers] = useState(initialLayers)
  const [chosen,setChosen] = useState<Note[]>([])
  const [tab,setTab] = useState<typeof tabs[number]>('Scale')
  const [manualRoot,setManualRoot] = useState('')
  const [chord,setChord] = useState<ChordChoice>()
  const [voice,setVoice] = useState(0)
  const [chordView,setChordView] = useState<'within'|'containing'>('within')
  const [action,setAction] = useState<Action>('Scale')
  const [direction,setDirection] = useState('Ascending')
  const [strum,setStrum] = useState('Together')
  const [strumMs,setStrumMs] = useState(35)
  const [duration,setDuration] = useState(350)
  const [bpm,setBpm] = useState(96)
  const [volume,setVolume] = useState(65)
  const [loop,setLoop] = useState(false)
  const [scaleStart,setScaleStart] = useState('')
  const [playing,setPlaying] = useState<Note[]>([])
  const [status,setStatus] = useState<'playing'|'paused'|'stopped'>('stopped')
  const [audio] = useState(()=>new GuitarAudio((notes,state)=>{setPlaying(notes);setStatus(state)}))
  useEffect(()=>()=>audio.stop(),[audio])
  const tuning = tunings[tuningName]
  const tonic = rootPitch(root)
  const scale = scales[scaleIndex]
  const scalePitches = useMemo(()=>tones(tonic,scale),[tonic,scale])
  const scaleNames = spelled(root,scale)
  const degreeMap = new Map(scalePitches.map((n,i)=>[n,scale.degrees[i]]))
  const names = new Map(scalePitches.map((n,i)=>[n,scaleNames[i]]))
  const name = (n:number) => names.get(pc(n)) ?? pitchName(n,root.includes('♭'))
  const allPositions = useMemo(()=>scaleIndex<2?pentatonicPositions(tuning,frets,tonic,scaleIndex===0):[],[tuning,frets,tonic,scaleIndex])
  const neck = useMemo(()=>fretboard(tuning,frets),[tuning,frets])
  const activePositions = position ? allPositions.filter(p=>p.number===position) : allPositions
  const neighbors = position && scaleIndex<2 ? allPositions.filter(p=>p.number===position%5+1 || p.number===(position+3)%5+1) : []
  const scaleNotes = neck.filter(n=>scalePitches.includes(pc(n.midi)) && (!position ||
    (scaleIndex<2 ? activePositions.some(p=>p.rows[n.string].notes.some(note=>note.fret===n.fret)) : n.fret>=position && n.fret<position+5)))
  const currentLayers = {...layers,names:layers.names&&mode==='Full',degrees:layers.degrees&&mode!=='Practice',square:layers.square&&scaleIndex<2,rectangle:layers.rectangle&&scaleIndex<2}
  const chordRoot = chord ? rootPitch(chord.root) : -1
  const selectedChordName = chord?.root ?? root
  const chordPitches = useMemo(()=>chord ? tones(chordRoot,chord.type).filter(n=>!chord.missing.includes(n)) : [],[chord,chordRoot])
  const variants = useMemo(()=>chord ? voicings(tuning,frets,chordRoot,chord.type,chordPitches) : [],[tuning,frets,chord,chordRoot,chordPitches])
  const voicing = variants[voice] ?? []
  const detected = detect(chosen.map(n=>n.midi),manualRoot?rootPitch(manualRoot):undefined)
  const within = useMemo(()=>chordsInScale(scalePitches),[scalePitches])
  const containing = useMemo(()=>chordPitches.length ? containingScales(chordPitches) : [],[chordPitches])
  const keys = (notes:Note[]) => new Set(notes.map(noteKey))
  const changeRoot = (value:string) => {
    audio.stop();setRoot(value);setScaleStart('')
    if (chord?.root===root && !chord.missing.length) setChord({...chord,root:value})
    setVoice(0)
  }
  const changeScale = (index:number) => {
    audio.stop();setScale(index);setScaleStart('')
    if ((index<2)!==(scaleIndex<2)) setPosition(0)
  }
  const chooseChord = (value:ChordChoice|undefined) => {
    audio.stop();setChord(value);setVoice(0);setLayers(previous=>({...previous,chord:true}))
  }
  const toggleLayer = (key:keyof Layers) => setLayers(previous=>({...previous,[key]:!previous[key]}))
  const selectedKeys = keys(chosen)
  const handleNote = (note:Note) => {
    void audio.preview(note.midi)
    setChosen(previous=>previous.some(n=>noteKey(n)===noteKey(note)) ? previous.filter(n=>noteKey(n)!==noteKey(note)) : [...previous,note])
    if (scalePitches.includes(pc(note.midi))) setScaleStart(noteKey(note))
    setTab('Selection')
  }
  const restrictFrets = (count:number) => {
    audio.stop();setFrets(count);setChosen(previous=>previous.filter(note=>note.fret<=count));setVoice(0)
    if (scaleIndex>=2 && position>count-4) setPosition(count-4)
    if (Number(scaleStart.split(':')[1])>count) setScaleStart('')
  }
  const changeTuning = (value:keyof typeof tunings) => {
    audio.stop();setTuning(value);setVoice(0);setScaleStart('')
    setChosen(previous=>previous.map(note=>noteAt(tunings[value],note.string,note.fret)))
  }
  const selectPosition = (value:number) => {audio.stop();setPosition(value);setScaleStart('')}
  const scalePlayback = ():Note[] => {
    const byPitch = new Map<number,Note>()
    const tapped = neck.find(n=>noteKey(n)===scaleStart && scalePitches.includes(pc(n.midi)))
    const candidates = tapped && !scaleNotes.includes(tapped) ? neck.filter(n=>scalePitches.includes(pc(n.midi))) : scaleNotes
    const anchor = tapped?.fret ?? 5
    for (const note of candidates) {
      const previous = byPitch.get(note.midi)
      if (!previous || note===tapped || Math.abs(note.fret-anchor)<Math.abs(previous.fret-anchor)) byPitch.set(note.midi,note)
    }
    const ordered = [...byPitch.values()].sort((a,b)=>a.midi-b.midi)
    const descending = direction==='Descending'
    const start = tapped ?? (descending ? [...ordered].reverse() : ordered).find(n=>pc(n.midi)===tonic)
    if (!start) return descending ? ordered.reverse() : ordered
    const oriented = descending ? ordered.reverse() : ordered
    const phrase = oriented.filter(n=>descending?n.midi<=start.midi:n.midi>=start.midi).filter(n=>Math.abs(n.midi-start.midi)<=12)
    return direction==='Up and down' ? [...phrase,...phrase.slice(0,-1).reverse()] : phrase
  }
  const play = (next:Action) => {
    setAction(next)
    const chordNotes = next==='Notes' ? chosen : next==='Chord' ? (voicing.length?voicing:chosen) : (chosen.length?chosen:voicing)
    const beat = 60/Math.min(300,Math.max(30,bpm || 96))
    const length = duration/1000
    let notes = next==='Scale' ? scalePlayback() : [...chordNotes]
    if (!notes.length) return
    let steps:Step[]
    if (next==='Chord' || next==='Notes') {
      if (strum==='Together') steps = [{notes,at:0,duration:length}]
      else {
        notes.sort((a,b)=>(a.string-b.string || a.fret-b.fret)*(strum==='Downstroke'?1:-1))
        steps=notes.map((note,i)=>({notes:[note],at:i*strumMs/1000,duration:length}))
      }
    } else {
      if (next==='Arpeggio') {
        notes.sort((a,b)=>a.midi-b.midi)
        if (direction==='Descending') notes.reverse()
        if (direction==='Up and down') notes=[...notes,...notes.slice(0,-1).reverse()]
      }
      steps=notes.map((note,i)=>({notes:[note],at:i*beat,duration:length}))
    }
    void audio.play(steps,steps.at(-1)!.at+Math.max(beat,length)+.035,loop)
  }
  const chordName = (value:ChordChoice) => value.root+value.type.suffix
  const currentChordNames = chord ? spelled(chord.root,chord.type) : []
  const containmentCount = chordPitches.filter(p=>scalePitches.includes(p)).length

  const degreeCards = (noteNames:string[],formula:Formula) => <div className="degree-cards">{noteNames.map((n,i)=><div className={i===0?'degree-card root-card':'degree-card'} key={i}><strong>{n}</strong><span>{formula.degrees[i]}</span></div>)}</div>

  return <div className="app">
    <header className="masthead">
      <div className="brand"><span className="brandmark" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M6 7h16M6 14h16M6 21h16M10 5v18M18 5v18"/><circle cx="10" cy="14" r="2.5"/><circle cx="18" cy="7" r="2.5"/></svg></span><span>Fretlab<small>GUITAR THEORY WORKBENCH</small></span></div>
      <div className="header-actions">
        <button className="subtle" disabled={mode!=='Full'} aria-pressed={currentLayers.names} onClick={()=>toggleLayer('names')}>Names</button>
        <button className="subtle" disabled={mode==='Practice'} aria-pressed={currentLayers.degrees} onClick={()=>toggleLayer('degrees')}>Degrees</button>
        <button className="subtle clear" onClick={()=>{audio.stop();setChosen([]);setManualRoot('')}}>Clear selection</button>
      </div>
    </header>
    <main>
      <section className="intro"><div><h1>Fretboard Explorer</h1><p>See how notes, shapes, and chords connect across the neck.</p></div><div className="key-display"><strong>{root}</strong><span>{scale.label}</span></div></section>
      <div className="toolbar surface">
        <Select label="Root" value={root} onChange={changeRoot}>{roots.map(n=><option key={n}>{n}</option>)}</Select>
        <Select label="Scale" value={scaleIndex} onChange={v=>changeScale(Number(v))}>{scales.map((s,i)=><option key={s.label} value={i}>{s.label}</option>)}</Select>
        <Select label="Chord" value={chord ? chords.indexOf(chord.type) : ''} onChange={v=>{chooseChord(v===''?undefined:{root:selectedChordName,type:chords[Number(v)],missing:[]});if(v!=='')setTab('Chords')}}><option value="">Choose a chord</option>{chords.map((c,i)=><option key={c.label} value={i}>{selectedChordName} {c.label.toLowerCase()}</option>)}</Select>
        <Select label="Tuning" value={tuningName} onChange={v=>changeTuning(v as keyof typeof tunings)}>{Object.keys(tunings).map(n=><option key={n}>{n}</option>)}</Select>
        <Select label="Frets" value={frets} onChange={v=>restrictFrets(Number(v))}>{[12,15,22,24].map(v=><option key={v}>{v}</option>)}</Select>
      </div>

      <div className="workspace">
        <section className="surface board-panel">
          <div className="panel-head"><div><h2>Fretboard</h2><span className="muted">Click any fret to play and select a note</span></div>
            <div className="segments" aria-label="Display mode">{modes.map(m=><button key={m} aria-pressed={m===mode} onClick={()=>{setMode(m);setLayers(previous=>({...previous,names:m==='Full',degrees:m!=='Practice',roots:true}))}}>{m}</button>)}</div>
          </div>
          <div className="position-bar"><span className="caption">{scaleIndex<2?'PENTATONIC POSITION':'FRET POSITION'}</span>
            {scaleIndex<2 ? <div className="segments positions">
              <button aria-pressed={!position} onClick={()=>selectPosition(0)}>All</button>
              {[1,2,3,4,5].map(p=><button key={p} aria-pressed={p===position} onClick={()=>selectPosition(p)}>{p}</button>)}
              <button aria-label="Previous position" title="Previous position" onClick={()=>selectPosition(position<=1?5:position-1)}>‹</button><button aria-label="Next position" title="Next position" onClick={()=>selectPosition(position%5+1)}>›</button>
            </div> : <Select label="Fret range" value={position} onChange={v=>selectPosition(Number(v))}><option value={0}>Whole neck</option>{Array.from({length:frets-4},(_,i)=><option key={i} value={i+1}>{i+1}–{i+5}</option>)}</Select>}
          </div>
          <Board tuning={tuning} frets={frets} root={tonic} chordRoot={chordRoot} positions={activePositions} neighbors={neighbors}
            degreeMap={degreeMap} detectionRoot={detected[0]?.root ?? -1} names={names} layers={currentLayers} selected={selectedKeys} playing={keys(playing)} chordTones={chordPitches} voiced={keys(voicing)} onNote={handleNote} allowedScale={keys(scaleNotes)} range={scaleIndex>=2 && position?[position,position+4]:undefined}/>
          <div className="layer-bar">
            {(Object.keys(labels) as Array<keyof Layers>).map(key=><button className={'layer layer-'+key} key={key} aria-pressed={currentLayers[key]}
              disabled={((key==='square'||key==='rectangle')&&scaleIndex>=2) || (key==='names'&&mode!=='Full') || (key==='degrees'&&mode==='Practice')}
              onClick={()=>toggleLayer(key)}><i/>{labels[key]}</button>)}
          </div>
          {position>0 && scaleIndex<2 && <div className="board-foot">Position {position} shares its edge notes with positions {(position+3)%5+1} and {position%5+1}. Enable position boundaries to trace their overlap.</div>}
        </section>

        <aside className="surface inspector">
          <div className="tabs" role="tablist" aria-label="Theory inspector">{tabs.map(t=><button role="tab" aria-selected={t===tab} aria-controls="inspector-content" key={t} onClick={()=>setTab(t)}>{t}</button>)}</div>
          <div className="inspector-content" id="inspector-content" role="tabpanel" aria-label={tab}>
            {tab==='Scale' && <><span className="caption">CURRENT SCALE</span><h2>{root} {scale.label.toLowerCase()}</h2>{degreeCards(scaleNames,scale)}
              <div className="formula"><span>Formula</span><strong>{scale.degrees.join(' · ')}</strong></div>
              <div className="formula"><span>Semitones</span><strong>{scale.semitones.join(' · ')}</strong></div>
              <p className="explain">{scaleIndex<2?'The square spans two frets per string, and the rectangle spans three. The root markers show the tonal center.':'The highlighted notes show the scale across the neck. Choose a fret range to practice a smaller pattern.'}</p>
              <button className="inline" onClick={()=>{setChordView('within');setTab('Chords')}}>Explore chords in this scale</button></>}
            {tab==='Selection' && <><span className="caption">SELECTED NOTES</span><h2>{chosen.length} {chosen.length===1?'note':'notes'} selected</h2>
              {chosen.length ? <div className="chips">{[...chosen].sort((a,b)=>a.midi-b.midi).map(n=><button key={noteKey(n)} title={'Remove MIDI '+n.midi} onClick={()=>setChosen(chosen.filter(m=>noteKey(m)!==noteKey(n)))}>{name(n.midi)}{octave(n.midi)} ×</button>)}</div> : <p className="explain">Select notes on the fretboard to identify their chord.</p>}
              {chosen.length>1 && <><Select label="Detection root" value={manualRoot} onChange={setManualRoot}><option value="">Automatic</option>{roots.map(n=><option key={n}>{n}</option>)}</Select>
              {detected.length ? <div className="list">{detected.map(d=>{
                const raw = name(d.root)
                const label = roots.includes(raw) ? raw : pitchName(d.root,root.includes('♭'))
                return <div className="result" key={d.root+':'+d.type.label}>
                  <button className="inline" onClick={()=>{chooseChord({root:label,type:d.type,missing:d.missing});setTab('Chords')}}>{label+d.type.suffix}{d.bassIndex>0?'/'+name(d.bass):''}</button>
                  <span>{d.missing.length?'Partial · missing '+d.missing.map(name).join(', '):inversion(d.bassIndex)}</span>
                  <small>{d.type.degrees.join(' · ')}<br/>{spelled(roots.includes(label)?label:pitchName(d.root),d.type).filter((_,i)=>!d.missing.includes(tones(d.root,d.type)[i])).join(' · ')}<br/>{d.type.degrees.map(intervalName).join(' · ')}</small>
                </div>})}</div> : <p className="explain">This selection has no match in the chord library. From the bass: {[...new Set(chosen.map(n=>pc(n.midi-Math.min(...chosen.map(m=>m.midi)))))].sort((a,b)=>a-b).join(', ')} semitones.</p>}</>}
            </>}
            {tab==='Chords' && <><div className="segments chord-tabs">
              <button aria-pressed={chordView==='within'} onClick={()=>setChordView('within')}>Scale to chords</button><button aria-pressed={chordView==='containing'} onClick={()=>setChordView('containing')}>Chord to scales</button>
            </div>
              {chord && <div className="chord-detail"><h2>{chordName(chord)}</h2><Select label="Chord root" value={chord.root} onChange={v=>chooseChord({root:v,type:chord.type,missing:[]})}>{roots.map(n=><option key={n}>{n}</option>)}</Select>{degreeCards(currentChordNames,chord.type)}
                <div className="formula"><span>{chord.missing.length?'Partial · missing '+chord.missing.map(name).join(', '):'Complete chord'}</span><strong>{chord.type.degrees.join(' · ')}</strong></div>
                <p className="explain">{chord.type.degrees.map(intervalName).join(' · ')}</p>
                {variants.length ? <><Select label="Guitar voicing" value={voice} onChange={v=>{audio.stop();setVoice(Number(v))}}>{variants.map((notes,i)=><option key={i} value={i}>{i+1} · {inversion(tones(chordRoot,chord.type).indexOf(pc(Math.min(...notes.map(n=>n.midi)))))} · {tuning.map((_,s)=>notes.find(n=>n.string===s)?.fret??'×').join(' ')}</option>)}</Select>
                <button className="inline voice-play" onClick={()=>play('Chord')}>Play voicing</button></> : <p className="explain">No playable voicings in this fret range.</p>}
              </div>}
              {chordView==='within' ? <><span className="caption">AVAILABLE IN {root} {scale.label.toUpperCase()}</span><div className="list chord-list">{within.map(item=>{
                const raw=name(item.root)
                const itemRoot=roots.includes(raw)?raw:pitchName(item.root,root.includes('♭'))
                const value={root:itemRoot,type:item.type,missing:item.missing}
                const presentNames=spelled(itemRoot,item.type).filter((_,i)=>item.present.includes(tones(item.root,item.type)[i]))
                return <button className="list-button" key={item.root+':'+item.type.label} onClick={()=>chooseChord(value)}><strong>{chordName(value)}</strong><span>{presentNames.join(' · ')}</span><small>{item.missing.length?'Partial':item.present.length===2?'Dyad':'Complete'}</small></button>
              })}</div></> : <><span className="caption">SCALES THAT CONTAIN THE CHORD TONES</span>{!chord && <p className="explain">Choose a chord to find matching scales.</p>}
              <div className="list chord-list">{containing.map(item=><button className="list-button" key={item.root+':'+item.index} onClick={()=>{audio.stop();setRoot(roots.includes(name(item.root))?name(item.root):pitchName(item.root));changeScale(item.index)}}><strong>{name(item.root)}</strong><span>{item.type.label}</span></button>)}</div></>}
            </>}
            {tab==='Theory' && <><span className="caption">NOTE RELATIONSHIPS</span><h2>{root} {scale.label.toLowerCase()}</h2>
              <ul className="theory-list">{scaleNames.map((n,i)=><li key={i}><strong>{n}</strong><span>{intervalName(scale.degrees[i])}</span>{chordPitches.includes(scalePitches[i]) && <small>Chord tone</small>}</li>)}</ul>
              {chord && <><h3>{chordName(chord)} in this scale</h3><p className="explain">{containmentCount} of {chordPitches.length} present chord tones belong to this scale.</p><ul className="theory-list">{chordPitches.map(p=><li key={p}><strong>{currentChordNames[tones(chordRoot,chord.type).indexOf(p)]}</strong><span>{degreeMap.has(p)?'Scale degree '+degreeMap.get(p):'Outside the scale'}</span></li>)}</ul></>}
            </>}
          </div>
        </aside>
      </div>

      <section className="surface playback" aria-label="Audio playback">
        <div className="playback-top"><div className="flex items-center gap-3"><span className={'transport-dot '+status}/><h2>Playback</h2></div><span className="caption" aria-live="polite">{status==='playing'?'PLAYING '+action.toUpperCase():status.toUpperCase()}</span></div>
        <div className="transport">
          <button className="play" onClick={()=>status==='paused'?void audio.resume():status==='playing'?audio.pause():play(action)}>{status==='playing'?'Ⅱ Pause':status==='paused'?'▶ Resume':'▶ Play'}</button>
          <button onClick={()=>audio.stop()} aria-label="Stop playback">■ Stop</button>
          <button aria-pressed={loop} onClick={()=>{setLoop(!loop);audio.setLoop(!loop)}}>Loop</button>
          <div className="transport-separator"/>
          {(['Notes','Chord','Arpeggio','Scale'] as const).map(item=><button key={item} aria-pressed={action===item} disabled={item==='Notes'?!chosen.length:item==='Scale'?false:!chosen.length&&!voicing.length} onClick={()=>play(item)}>Play {item.toLowerCase()}</button>)}
        </div>
        <div className="audio-settings">
          <label className="field tempo"><span>Tempo · BPM</span><input type="number" min="30" max="300" value={bpm} onChange={e=>setBpm(Number(e.target.value))} onBlur={()=>setBpm(Math.min(300,Math.max(30,bpm)))}/></label>
          <Select label="Direction" value={direction} onChange={setDirection}>{['Ascending','Descending','Up and down'].map(d=><option key={d}>{d}</option>)}</Select>
          <Select label="Strum" value={strum} onChange={setStrum}>{['Together','Downstroke','Upstroke'].map(d=><option key={d}>{d}</option>)}</Select>
          {strum!=='Together'&&<label className="field"><span>Strum gap · {strumMs} ms</span><input type="range" min="10" max="150" value={strumMs} onChange={e=>setStrumMs(+e.target.value)}/></label>}
          <label className="field"><span>Duration · {duration} ms</span><input type="range" min="80" max="1000" step="10" value={duration} onChange={e=>setDuration(+e.target.value)}/></label>
          <label className="field"><span>Volume · {volume}%</span><input type="range" min="0" max="100" value={volume} onChange={e=>{setVolume(+e.target.value);audio.setVolume(+e.target.value/100)}}/></label>
          <Select label="Scale start" value={scaleStart} onChange={setScaleStart}><option value="">Automatic</option>{neck.filter(n=>scalePitches.includes(pc(n.midi))).sort((a,b)=>a.midi-b.midi).map(n=><option key={noteKey(n)} value={noteKey(n)}>{name(n.midi)}{octave(n.midi)} · string {6-n.string}, fret {n.fret}</option>)}</Select>
        </div>
      </section>
    </main>
    <footer><span>Fretlab</span><a href="https://fretscience.com/2022/10/30/the-rectangle-and-the-stack" target="_blank" rel="noreferrer">Pentatonic geometry inspired by Fret Science</a></footer>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
