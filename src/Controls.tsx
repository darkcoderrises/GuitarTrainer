import { useState } from 'react'
import { roots, scales } from './theory'
import type { Note } from './fretboard'
import { progressionCategories, type ProgressionPlayback } from './progressions'
import { stringGroups, stringGroupLabel, type VoicingFilter } from './progressionVoicings'

type Choice = {key:string;label:string;detail?:string}
type ProgressionControls = {
  options:(Choice&{category:typeof progressionCategories[number]|'Recorded'})[]; preset:number; bars:(Choice&Diagram)[]; active:number; savedSelection?:string
  filter:VoicingFilter; onFilter:(filter:VoicingFilter)=>void; missingVoicings:number; spreadFallbacks:number
  mode:ProgressionPlayback; onMode:(mode:ProgressionPlayback)=>void
  tempo:number; loop:boolean; canRandomize:boolean; onRandomize:()=>void; onTempo:(tempo:number)=>void; onLoop:()=>void
  playing:boolean; onPlay:()=>void
  onPreset:(index:number)=>void; onBar:(index:number)=>void
}
type Props = {
  root:string; onRoot:(root:string)=>void; scaleIndex:number; onScale:(index:number)=>void
  scaleOn:boolean; onScaleOverlay:()=>void; chordOn:boolean; onChordOverlay:()=>void
  wholeChord:boolean; onWholeChord:()=>void
  positions:Choice[]; position:string; onPosition:(key:string)=>void; extraNotes:boolean
  degrees:(Choice&{inScale?:boolean;typeName?:string})[][]; activeChord:string; chordLabel:string; onDegree:(index:number,variant?:number)=>void
  inversions:(Choice&{available:boolean;count:number})[]; inversion:string; onInversion:(key:string)=>void
  voicings:string[]; voicingIndex:number; onVoicing:(index:number)=>void
  canRandomize:boolean; onRandomize:()=>void
  editingProgression:boolean; omittedDegrees:string[]; chordDegree?:number; canPlayChord:boolean; onPlayChord:()=>void
  selectedCount:number; chordMatches:Choice[]; scaleMatches:Choice[]
  onChordMatch:(index:number)=>void; onScaleMatch:(index:number)=>void; onClear:()=>void
  recording?:{bars:Diagram[];onSave:()=>void;onUndo:()=>void}; onToggleRecording:()=>void
  onPlayScale:()=>void; progression?:ProgressionControls; onProgression:()=>void
}

function VoicingCards({items,active,onSelect}:{items:string[];active:number;onSelect:(index:number)=>void}) {
  const [limit,setLimit]=useState(12)
  return <fieldset>
    <legend>Voicings <span>{items.length} shapes · low E to high E</span></legend>
    <div className="chord-card-list voicing-list">
      {items.slice(0,Math.max(limit,active+1)).map((item,i)=><button className="chord-choice-card fret-card" key={item} aria-label={'Voicing '+(i+1)+', frets '+item} aria-pressed={active===i} onClick={()=>onSelect(i)}>
        {item.split(' ').map((fret,string)=><span key={string} className={fret==='×'?'muted-string':''}>{fret}</span>)}
      </button>)}
    </div>
    {limit<items.length&&<button onClick={()=>setLimit(limit+12)}>Show more voicings</button>}
  </fieldset>
}

type Diagram = {label:string; notes:Note[]}

export function ChordDiagram({label,notes}:Diagram) {
  const fretted=notes.filter(note=>note.fret>0)
  const first=fretted.length?Math.min(...fretted.map(note=>note.fret)):1
  const columns=4
  const spacing=14
  const span=fretted.length?Math.max(...fretted.map(note=>note.fret))-first+1:1
  const wide=span>columns
  const noteX=(note:Note)=>note.fret?13+(note.fret-first+.5)*spacing*columns/Math.max(span,columns):7
  return <span className="mini-chord">
    <strong>{label}</strong>
    <svg viewBox="0 0 76 43" role="img" aria-label={label+' fingering, '+(notes.length?notes.map(note=>'string '+(6-note.string)+' fret '+note.fret).join(', '):'no voicing')}>
      <text className="mini-fret-number" x="13" y="9">{first}</text>
      {Array.from({length:6},(_,string)=><line key={string} className="mini-string" x1="13" x2={13+columns*spacing} y1={12+string*5.4} y2={12+string*5.4}/>)}
      {!wide&&Array.from({length:columns+1},(_,fret)=><line key={fret} className="mini-fret" x1={13+fret*spacing} x2={13+fret*spacing} y1="12" y2="39"/>)}
      {notes.map(note=><g key={note.string}>
        <circle className={note.fret?'mini-note':'mini-note mini-open'} cx={noteX(note)} cy={12+(5-note.string)*5.4} r="2.5"/>
        {wide&&note.fret>0&&<text className="mini-note-fret" x={noteX(note)+(noteX(note)>58?-4:4)} y={12+(5-note.string)*5.4}
          textAnchor={noteX(note)>58?'end':'start'} dominantBaseline="central">{note.fret}</text>}
      </g>)}
    </svg>
  </span>
}

function ChordDiagramRow({bars,active,onSelect,panel=false}:{
  bars:(Diagram&{detail?:string})[];active?:number;onSelect?:(index:number)=>void;panel?:boolean
}) {
  return <div className={'progression-mini-chords'+(panel?' progression-bars':'')} aria-label={onSelect?'Progression chords':'Chord diagrams'}>
    {bars.map((bar,i)=>onSelect
      ?<button className="mini-chord-cell" key={i} data-active={active===i} aria-pressed={active===i}
        aria-label={'Bar '+(i+1)+' · '+(bar.detail?bar.detail+' · ':'')+bar.label} onClick={()=>onSelect(i)}><ChordDiagram {...bar}/></button>
      :<div className="mini-chord-cell" key={i} data-active={active===i}><ChordDiagram {...bar}/></div>)}
  </div>
}

export function ProgressionCard({name,bars,active,playing,ready,caption,onPlay,onSave,onDelete,onExplore,onSelect,entering}:{
  name:string;bars:Diagram[];active?:number;playing:boolean;ready:boolean;caption:string
  onPlay:()=>void;onExplore:()=>void;onSelect?:(index:number)=>void;onSave?:()=>void;onDelete?:()=>void;entering?:boolean
}) {
  const playLabel=(playing?'Stop':'Play')+' '+(onSave?'progression':'saved progression · '+name)
  return <section className="progression-summary-card" aria-label={caption} data-playing={playing} data-entering={!!entering}>
    <ChordDiagramRow bars={bars} active={active} onSelect={onSelect}/>
    <div className="current-progression-actions">
      <button className="accent" disabled={!playing&&!ready} aria-label={playLabel} onClick={onPlay}>{playing?'Stop':'Play'}</button>
      <button onClick={onExplore}>Explore</button>
      {onSave&&<button disabled={!ready} onClick={onSave}>Save</button>}
      {onDelete&&<button className="delete-progression" aria-label={'Delete saved progression · '+name} onClick={onDelete}>Delete</button>}
    </div>
  </section>
}

function ProgressionPanel(p:ProgressionControls) {
  const [category,setCategory]=useState(p.options[p.preset].category)
  return <div className="control-detail progression-panel">
    <nav className="control-buttons progression-categories" aria-label="Progression styles">
      {[...progressionCategories,...(p.options.some(item=>item.category==='Recorded')?['Recorded' as const]:[])].map(style=><button key={style} aria-pressed={category===style} onClick={()=>setCategory(style)}>{style}</button>)}
    </nav>
    <div className="progression-presets" aria-label="Progression presets">
      {p.options.map((preset,i)=>preset.category===category&&<button className="chord-choice-card" key={preset.key} aria-pressed={p.preset===i} onClick={()=>p.onPreset(i)}>
        <strong>{preset.label}</strong><span>{preset.detail}</span>
      </button>)}
    </div>
    <fieldset className="progression-voicing-options">
      <legend>Voicing filters</legend>
      <div className="control-row progression-voicing-filters">
        <label className="field"><span>Fingering</span><select value={p.filter.fingering} onChange={e=>p.onFilter({...p.filter,fingering:e.target.value as VoicingFilter['fingering']})}>
          <option value="any">Any fingering</option><option value="open">Open chords only</option><option value="fretted">Fretted chords only</option>
        </select></label>
        <label className="field"><span>Strings</span><select value={p.filter.strings} onChange={e=>p.onFilter({...p.filter,strings:e.target.value})}>
          <option value="">Any strings</option>{stringGroups.map(group=><option key={group} value={group}>{stringGroupLabel(group)}</option>)}
        </select></label>
        <label className="field"><span>Neck area</span><select value={p.filter.neck} onChange={e=>p.onFilter({...p.filter,neck:e.target.value as VoicingFilter['neck']})}>
          <option value="any">Anywhere</option><option value="low">Low · frets 1–5</option><option value="middle">Middle · frets 6–12</option><option value="high">High · fret 13 and up</option>
        </select></label>
        <label className="field"><span>Voicing spread</span><select value={p.filter.spread} onChange={e=>p.onFilter({...p.filter,spread:e.target.value as VoicingFilter['spread']})}>
          <option value="any">Any spread</option><option value="compact">Compact · up to an octave</option><option value="wide">Wide · over an octave</option>
        </select></label>
        <button aria-pressed={p.filter.threeNotes} onClick={()=>p.onFilter({...p.filter,threeNotes:!p.filter.threeNotes})}>Three notes</button>
      </div>
      {p.spreadFallbacks>0&&<p className="muted" role="status">{p.spreadFallbacks} {p.spreadFallbacks===1?'bar uses':'bars use'} the closest available spread for these strings and neck area.</p>}
      {p.missingVoicings>0&&<p className="muted" role="status">{p.missingVoicings} {p.missingVoicings===1?'bar has':'bars have'} no voicing with these settings.</p>}
    </fieldset>
    <div className="progression-track">
      <div className="progression-transport">
        <div className="segments" role="group" aria-label="Progression playback mode">
          <button aria-pressed={p.mode==='chords'} onClick={()=>p.onMode('chords')}>Chords</button>
          <button aria-pressed={p.mode==='arpeggio'} onClick={()=>p.onMode('arpeggio')}>Arpeggio</button>
        </div>
        <button className="accent" disabled={!p.playing&&p.missingVoicings===p.bars.length} onClick={p.onPlay}>{p.playing?'Stop progression':'Play progression'}</button>
        <button aria-pressed={p.loop} onClick={p.onLoop}>Loop</button>
        <button disabled={!p.canRandomize} onClick={p.onRandomize}>Randomize progression</button>
        <label className="progression-tempo"><span>Tempo</span><select value={p.tempo} onChange={e=>p.onTempo(Number(e.target.value))}>
          {[60,72,84,96,108,120,132,144,160].map(bpm=><option key={bpm} value={bpm}>{bpm} BPM</option>)}
        </select></label>
      </div>
      <ChordDiagramRow bars={p.bars} active={p.active} onSelect={p.onBar} panel/>
    </div>
  </div>
}

export function Controls(p:Props) {
  return <section className="surface board-controls" aria-label="Fretboard controls">
    <div className="control-row">
      <label className="field"><span>Root</span><select value={p.root} onChange={e=>p.onRoot(e.target.value)}>
        <option value="" disabled>Choose a root</option>
        {roots.map(root=><option key={root}>{root}</option>)}
      </select></label>
      <label className="field"><span>Scale</span><select disabled={!p.root} value={p.scaleIndex} onChange={e=>p.onScale(Number(e.target.value))}>
        {scales.map((scale,i)=><option key={scale.label} value={i}>{scale.label}</option>)}
      </select></label>
      <div className="overlay-actions">
        <button disabled={!p.root} aria-pressed={p.scaleOn&&!p.progression&&!p.recording} onClick={p.onScaleOverlay}>Scale overlay</button>
        <button disabled={!p.root} aria-pressed={p.chordOn&&!p.progression&&!p.recording} onClick={p.onChordOverlay}>Chord overlay</button>
        <button disabled={!p.root} aria-pressed={!!p.progression} onClick={p.onProgression}>Progressions</button>
        <button aria-pressed={!!p.recording} onClick={p.onToggleRecording}>Record progression</button>
      </div>
    </div>
    {p.recording&&<section className="control-detail recording-panel" aria-label="Record progression">
      <h2>Record progression</h2>
      <p className="muted">Select a fret on each string you want to play, then choose a chord match to add it. Repeat for the next chord.</p>
      {p.recording.bars.length>0&&<ChordDiagramRow bars={p.recording.bars}/>}
      <div className="control-buttons">
        <button disabled={!p.recording.bars.length} onClick={p.recording.onUndo}>Undo last chord</button>
        <button className="accent" disabled={!p.recording.bars.length} onClick={p.recording.onSave}>Save progression</button>
      </div>
    </section>}
    {p.progression&&<ProgressionPanel key={p.progression.preset+':'+(p.progression.savedSelection??'')} {...p.progression}/>}
    {((!p.recording&&!p.progression&&(p.scaleOn||p.chordOn&&!p.wholeChord))||p.editingProgression)&&<div className="control-detail control-row">
      <label className="field"><span>Position</span><select value={p.position} onChange={e=>p.onPosition(e.target.value)}>
        {p.positions.map(position=><option key={position.key} value={position.key}>{position.key==='all'&&p.editingProgression?'Whole fretboard':position.label}</option>)}
      </select></label>
      {!p.progression&&p.scaleOn&&<button onClick={p.onPlayScale}>Play scale</button>}
      {!p.progression&&p.scaleOn&&p.extraNotes&&<span className="extra-note-legend">Additional scale notes</span>}
    </div>}
    {((!p.recording&&!p.progression&&p.chordOn)||p.editingProgression)&&<div className="control-detail">
      <div className="chord-overlay-heading">
        {!p.editingProgression&&<button aria-pressed={p.wholeChord} onClick={p.onWholeChord}>Whole fretboard</button>}
        {p.chordLabel&&<span className="chord-overlay-legend">{p.chordLabel} voicing</span>}
      </div>
      {p.editingProgression&&<button disabled={!p.canRandomize} onClick={p.onRandomize}>Randomize voicing</button>}
      {!p.progression&&<div className="degree-chords control-buttons" aria-label="Chords by scale degree">
        {p.degrees.map((choices,index)=>{
          const chord=choices[0]
          return <button key={index} disabled={!chord?.key} aria-pressed={p.chordDegree===index} onClick={()=>p.onDegree(index)}>
            <span>{chord.detail}</span><strong>{chord.label}</strong>
          </button>
        })}
      </div>}
      {p.chordLabel&&<div className="control-row chord-options">
        {!p.progression&&p.chordDegree!==undefined&&<label className="field"><span>Chord type</span>
          <select value={p.activeChord} onChange={e=>{
            const degree=p.chordDegree!
            p.onDegree(degree,p.degrees[degree].findIndex(choice=>choice.key===e.target.value))
          }}>
            {[[true,'In this scale'],[false,'Adds notes outside the scale']].map(([inScale,label])=><optgroup key={String(label)} label={String(label)}>
              {p.degrees[p.chordDegree!].filter(item=>item.inScale===inScale).map(item=><option key={item.key} value={item.key}>{item.label} · {item.typeName}</option>)}
            </optgroup>)}
          </select>
        </label>}
        <button disabled={!p.canPlayChord} onClick={p.onPlayChord}>Play chord</button>
        {p.omittedDegrees.length>0&&<span className="muted">Voicing omits {p.omittedDegrees.join(', ')}</span>}
      </div>}
      {p.chordLabel&&<div className="chord-explorer">
        <fieldset>
          <legend>Inversions</legend>
          <div className="chord-card-list">
            {p.inversions.map(item=><button className="chord-choice-card" key={item.key} disabled={!item.available} aria-pressed={p.inversion===item.key} onClick={()=>p.onInversion(item.key)}>
              <strong>{item.label}</strong><span>{item.detail}</span><small>{item.count} {item.count===1?'shape':'shapes'}</small>
            </button>)}
          </div>
        </fieldset>
        {p.voicings.length>0?<VoicingCards key={[p.chordLabel,p.inversion,p.position,p.wholeChord].join(':')}
          items={p.voicings} active={p.voicingIndex} onSelect={p.onVoicing}/>:<p className="muted">No voicing matches these settings</p>}
      </div>}
    </div>}
    {p.selectedCount>0&&<div className="control-detail suggestions">
      <div><h3>{p.recording?'Choose a chord to add':'Chords'}</h3><div className="control-buttons">
        {p.chordMatches.map((item,i)=><button key={item.key} onClick={()=>p.onChordMatch(i)}>{item.label}</button>)}
        {!p.chordMatches.length&&<span className="muted">No chord match yet</span>}
      </div></div>
      {!p.recording&&<div><h3>Possible scales</h3><div className="control-buttons scale-suggestions">
        {p.scaleMatches.map((item,i)=><button key={item.key} onClick={()=>p.onScaleMatch(i)}>{item.label}</button>)}
        {!p.scaleMatches.length&&<span className="muted">{p.selectedCount===1?'Select another note':'No matching scale'}</span>}
      </div></div>}
      <button className="clear-notes" onClick={p.onClear}>Clear selection</button>
    </div>}
  </section>
}
