import { useId } from 'react'
import { blocks, type Position } from './geometry'
import { fretboard, noteKey, type Note } from './fretboard'
import { octave, pc, pitchName } from './theory'

export type Layers = {names:boolean; degrees:boolean; roots:boolean; square:boolean; rectangle:boolean; chord:boolean; selected:boolean; bounds:boolean}
type Props = {
  tuning:number[]; frets:number; root:number; chordRoot:number; detectionRoot:number; positions:Position[]; neighbors:Position[];
  degreeMap:Map<number,string>; names:Map<number,string>; layers:Layers; selected:Set<string>;
  allowedScale:Set<string>; range?:[number,number]; phraseMarks:Map<string,number[]>; scopeChord:boolean; playing:Set<string>; chordTones:number[]; voiced:Set<string>; onNote:(note:Note)=>void
}

export function Board({tuning,frets,root,chordRoot,detectionRoot,positions,neighbors,degreeMap,names,layers,selected,playing,chordTones,voiced,onNote,allowedScale,range,phraseMarks,scopeChord}:Props) {
  const clip = useId()
  const width = 1100
  const cell = (width-94)/frets
  const nut = 67
  const x = (f:number) => f===0 ? Math.max(45,nut-.5*cell) : nut+(f-.5)*cell
  const y = (s:number) => 57+(5-s)*37
  const kindByNote = new Map<string, 'square'|'rectangle'>()
  for (const position of positions) for (const row of position.rows) for (const note of row.notes) {
    kindByNote.set(noteKey(note), row.kind)
  }
  const point = (note:Note) => x(note.fret)+','+y(note.string)
  const actualScale = (note:Note) => allowedScale.has(noteKey(note))
  return <div className="board-scroll"><svg className="board" viewBox={'0 0 '+width+' 297'} aria-label="Interactive six-string fretboard">
    <defs><clipPath id={clip}><rect x="37" y="38" width={nut+frets*cell-37} height="224"/></clipPath></defs>
    <rect className="neck" x={nut} y="39" width={frets*cell} height="221" rx="3"/>
    {Array.from({length:frets+1},(_,i)=><g key={i}>
      <text className={i===0?'open-label':'fret-label'} x={x(i)} y="25">{i===0?'0':i}</text>
      <line className={i===0?'nut':'wire'} x1={nut+i*cell} x2={nut+i*cell} y1="39" y2="260"/>
      {[3,5,7,9,12,15,17,19,21,24].includes(i) && (i%12===0
        ? <><circle className="inlay" cx={x(i)} cy="112" r="4"/><circle className="inlay" cx={x(i)} cy="187" r="4"/></>
        : <circle className="inlay" cx={x(i)} cy="149.5" r="4"/>)}
    </g>)}
    {tuning.map((m,s)=><g key={s}>
      <line className="string" x1="40" x2={nut+frets*cell} y1={y(s)} y2={y(s)} strokeWidth={.75+s*.15}/>
      <text className="string-name" x="17" y={y(s)}>{pitchName(m)}<tspan className="octave">{octave(m)}</tspan></text>
    </g>)}
    <g clipPath={'url(#'+clip+')'}>
      {layers.bounds && range && <rect className="boundary" x={x(range[0])-cell*.4} y="38" width={(range[1]-range[0]+.8)*cell} height="223" rx="6"/>}
      {layers.bounds && [...neighbors,...positions].map((position,index)=>{
        const all = position.rows.flatMap(row=>row.notes.map(n=>n.fret))
        const min = Math.min(...all)
        const max = Math.max(...all)
        return <rect className={'boundary '+(index<neighbors.length?'neighbor':'')} key={position.anchor} x={x(min)-cell*.38} y="38" width={(max-min+.76)*cell} height="223" rx="6"/>
      })}
      {positions.flatMap(position=>blocks(position).map((rows,i)=>{
        const kind = rows[0].kind
        if (!layers[kind]) return null
        const left = rows.map(row=>row.notes[0])
        const right = rows.map(row=>row.notes[1]).reverse()
        const key = position.anchor+':'+i
        return <g className={'geometry '+kind} key={key}>
          {rows.length===1
            ? <line x1={x(left[0].fret)} x2={x(right[0].fret)} y1={y(left[0].string)} y2={y(left[0].string)}/>
            : <polygon points={[...left,...right].map(point).join(' ')}/>}
          {rows.length>2 && rows.slice(1,-1).map(({notes})=><line key={notes[0].string} x1={x(notes[0].fret)} x2={x(notes[1].fret)} y1={y(notes[0].string)} y2={y(notes[0].string)}/>)}
        </g>
      }))}
    </g>
    {fretboard(tuning,frets).map(note=>{
      const key = noteKey(note)
      const pitch = pc(note.midi)
      const scale = actualScale(note)
      const chosen = selected.has(key)
      const sounding = playing.has(key)
      const phrase = phraseMarks.get(key)
      const chord = layers.chord && chordTones.includes(pitch) && (!scopeChord || scale)
      const voice = chord && voiced.has(key)
      const tonic = layers.roots && ((scale && pitch===root) || (chord && pitch===chordRoot) || (chosen && layers.selected && pitch===detectionRoot))
      const kind = kindByNote.get(key)
      const activeKind = kind && layers[kind] ? kind : ''
      const marker = scale || chord || (chosen && layers.selected) || sounding || !!phrase
      const name = names.get(pitch) ?? pitchName(pitch)
      const showDegree = scale && layers.degrees
      const aria = name+octave(note.midi)+', string '+(6-note.string)+', fret '+note.fret+', MIDI '+note.midi
      return <g key={key} className="hit" transform={'translate('+x(note.fret)+' '+y(note.string)+')'} role="button" tabIndex={note.fret===0?0:-1}
        aria-label={aria} aria-pressed={chosen} data-note={key} onClick={()=>onNote(note)}
        onKeyDown={e=>{
          if (e.key==='Enter'||e.key===' ') {e.preventDefault();onNote(note);return}
          const movement: Record<string,[number,number]> = {ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[1,0],ArrowDown:[-1,0]}
          const change = movement[e.key]
          if (!change) return
          e.preventDefault()
          const target = note.string+change[0]+':'+(note.fret+change[1])
          const svg = e.currentTarget.ownerSVGElement
          svg?.querySelector<SVGElement>('[data-note="'+target+'"]')?.focus()
        }}>
        <title>{aria}</title><rect className="target" x={-cell*.49} y="-18" width={cell*.98} height="36" rx="5"/>
        {!marker && layers.names && <text className="note-text hover-note">{name}</text>}
        {marker && <>
          <circle className={['marker',activeKind,tonic?'tonic':'',sounding?'sounding':''].join(' ')} r={scale||voice?11.8:chord?6:10}/>
          {chord && <circle className={voice?'voicing-ring':'chord-ring'} r={voice?15:scale?14:7}/>}
          {chosen && layers.selected && <circle className="selected-ring" r="15.8"/>}
          {phrase && <><circle className="phrase-ring" r="17.2"/><text className="phrase-number" x="13" y="-13">{phrase[0]}{phrase.length>1?'+':''}</text></>}
          {layers.names && (scale||voice||(chosen&&layers.selected)||sounding) && <text className="note-text" y={showDegree?-3:0}>{name}</text>}
          {showDegree && <text className={'degree-text '+(!layers.names?'solo':'')} y={layers.names?6:0}>{degreeMap.get(pitch)}</text>}
        </>}
      </g>
    })}
    <text x="17" y="285" className="board-caption">STRING</text><text x={width-27} y="285" textAnchor="end" className="board-caption">FRET</text>
  </svg></div>
}
