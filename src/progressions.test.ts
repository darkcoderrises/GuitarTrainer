import { it } from 'node:test'
import assert from 'node:assert/strict'
import { noteAt, tunings } from './fretboard'
import { chooseVoicingSpread, defaultVoicingFilter, isPlayableVoicing, nearbyProgressionVoicings, progressionVoicings, stringGroups, voicingMovement } from './progressionVoicings'
import { progressionCategories, progressionChords, progressionPlayback, progressions } from './progressions'
import { chords, pc, rootPitch } from './theory'

it('transposes familiar pop, minor jazz, and blues progressions',()=>{
  const get=(root:string,name:string)=>progressionChords(root,progressions.findIndex(p=>p.name===name))
  assert.deepEqual(get('D','Four-chord pop').map(chord=>chord.root+chord.type.suffix),['D','A','Bm','G'])
  assert.deepEqual(get('A','Minor ii–V–i').map(chord=>chord.root+chord.type.suffix),['Bm7♭5','E7','Am7'])
  assert.deepEqual(get('B♭','Quick-change blues').slice(0,4).map(chord=>chord.root+chord.type.suffix),['B♭7','E♭7','B♭7','B♭7'])
})

it('provides valid chords in every progression category',()=>{
  assert.deepEqual([...new Set(progressions.map(p=>p.category))],[...progressionCategories])
  for (let i=0;i<progressions.length;i++){
    for (const root of ['C','E♭','F♯']){
      assert.ok(progressionChords(root,i).every(chord=>chord.type&&rootPitch(chord.root)===chord.pitch))
    }
  }
})

it('filters open, fretted, and fixed three-string progression voicings',()=>{
  const tuning=tunings.Standard
  const get=(options:Partial<typeof defaultVoicingFilter>)=>progressionVoicings(tuning,22,0,chords[0],{...defaultVoicingFilter,...options})
  const open=get({fingering:'open'})
  const fretted=get({fingering:'fretted'})
  assert.ok(open.length&&fretted.length)
  assert.ok(open.every(notes=>notes.some(n=>n.fret===0)))
  assert.ok(fretted.every(notes=>notes.every(n=>n.fret>0)))
  assert.equal(new Set(stringGroups).size,20)
  const trio=get({strings:'2,3,4'})
  assert.ok(trio.length&&trio.every(notes=>notes.map(n=>n.string).join(',')==='2,3,4'))
  const shells=progressionVoicings(tuning,22,7,chords[9],{...defaultVoicingFilter,threeNotes:true})
  assert.ok(shells.length&&shells.every(notes=>notes.length===3&&[11,5].every(p=>notes.some(n=>pc(n.midi)===p))&&notes.some(n=>[7,2].includes(pc(n.midi)))))
})

it('keeps randomized grips playable and near adjacent chords, including the loop',()=>{
  const tuning=tunings.Standard
  const grip=(frets:number[])=>frets.map((fret,i)=>noteAt(tuning,i,fret))
  const start=grip([5,7,7])
  const near=grip([5,5,7])
  const distant=grip([17,17,19])
  const awkward=grip([5,5,10])
  const end=grip([7,7,6])
  assert.ok(!isPlayableVoicing(awkward))
  assert.ok(!isPlayableVoicing(grip([4,3,2,2,3,4])))
  assert.ok(voicingMovement(start,near)<voicingMovement(start,distant))
  const choices=nearbyProgressionVoicings([
    {notes:start,choices:[start]},
    {notes:distant,choices:[distant,near,awkward]},
    {notes:end,choices:[end]},
  ],true,()=>.5)
  assert.deepEqual(choices,[start,near,end])
  assert.deepEqual(nearbyProgressionVoicings([{notes:[],choices:[]}],false),[[]])
})

it('plays saved voicings as block chords or ascending arpeggios in the same bar timing',()=>{
  const tuning=tunings.Standard
  const high=noteAt(tuning,3,5), low=noteAt(tuning,1,3)
  const bars=[{notes:[high,low]},{notes:[]},{notes:[low]}]
  const chords=progressionPlayback(bars,120,'chords')
  const arpeggio=progressionPlayback(bars,120,'arpeggio')
  assert.equal(chords.duration,6)
  assert.equal(arpeggio.duration,chords.duration)
  assert.deepEqual(chords.steps.map(s=>[s.at,s.marker,s.notes]),[[0,0,[high,low]],[2,1,[]],[4,2,[low]]])
  assert.deepEqual(arpeggio.steps.map(s=>[s.at,s.marker,s.notes]),[[0,0,[low]],[1,0,[high]],[2,1,[]],[4,2,[low]]])
})

it('randomizes the neck area independently of the previous progression voicings',()=>{
  const tuning=tunings.Standard
  const shape=(frets:number[])=>frets.map((fret,string)=>noteAt(tuning,string,fret))
  const low=[shape([3,5,5]),shape([4,4,6]),shape([3,4,5])]
  const high=low.map(notes=>shape(notes.map(n=>n.fret+12)))
  const bars=(current:typeof low)=>current.map((notes,i)=>({notes,choices:[low[i],high[i]]}))
  assert.deepEqual(nearbyProgressionVoicings(bars(low),true,()=>.99),high)
  assert.deepEqual(nearbyProgressionVoicings(bars(high),true,()=>.01),low)
  assert.deepEqual(nearbyProgressionVoicings(bars(low),true,()=>.01),nearbyProgressionVoicings(bars(high),true,()=>.01))
})

it('combines neck area, pitch spread, and three-note filters',()=>{
  const get=(filter:Partial<typeof defaultVoicingFilter>)=>progressionVoicings(tunings.Standard,22,0,chords[0],{...defaultVoicingFilter,...filter})
  const cases=[
    {neck:'low',spread:'wide',min:1,max:5},
    {neck:'middle',spread:'compact',min:6,max:12},
    {neck:'high',spread:'wide',min:13,max:22},
  ] as const
  for(const {neck,spread,min,max} of cases){
    const choices=get({neck,spread,threeNotes:true,fingering:'fretted'})
    assert.ok(choices.length,neck+' '+spread)
    for(const notes of choices){
      const fret=Math.min(...notes.map(n=>n.fret))
      const span=Math.max(...notes.map(n=>n.midi))-Math.min(...notes.map(n=>n.midi))
      assert.ok(fret>=min&&fret<=max&&notes.length===3)
      assert.equal(span<=12,spread==='compact')
    }
  }
})

it('keeps all four rhythm-changes bars playable on the top three strings with the closest spread',()=>{
  const preset=progressions.findIndex(p=>p.name==='Rhythm changes turnaround')
  for(const chord of progressionChords('C',preset)){
    const scoped=progressionVoicings(tunings.Standard,22,chord.pitch,chord.type,{
      ...defaultVoicingFilter,fingering:'fretted',neck:'middle',strings:'3,4,5',threeNotes:true,
    })
    const {choices,spreadFallback}=chooseVoicingSpread(scoped,'wide')
    assert.ok(choices.length,chord.root+chord.type.suffix)
    assert.ok(spreadFallback)
    assert.ok(choices.every(notes=>isPlayableVoicing(notes)&&notes.map(n=>n.string).join(',')==='3,4,5'&&Math.min(...notes.map(n=>n.fret))>=6))
  }
})
