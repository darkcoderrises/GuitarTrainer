import type { Note } from './fretboard'
import { octave, pc, pitchName, rootPitch, spelled, tones, type Formula } from './theory'

export type Harmony={root:string;pitch:number;type:Formula;notes:Note[]}
export const harmonyName=(chord:Harmony)=>chord.root+chord.type.suffix

function noteName(chord:Harmony,midi:number) {
  const index=tones(chord.pitch,chord.type).indexOf(pc(midi))
  return index>=0?spelled(chord.root,chord.type)[index]:pitchName(midi)
}

export function chordColor(chord:Harmony) {
  const degrees=chord.type.degrees
  const names=spelled(chord.root,chord.type)
  const has=(degree:string)=>degrees.includes(degree)
  const name=(degree:string)=>names[degrees.indexOf(degree)]
  if(has('3')&&has('♭7'))return 'Listen to '+name('3')+' (3) against '+name('♭7')+' (♭7). They’re a tritone apart and can create a restless pull toward the next chord.'
  if(has('♭5'))return 'The flattened fifth, '+name('♭5')+', can give this chord an unstable edge. Hear it against the root and notice how it differs from a stable perfect fifth.'
  if(has('♯5'))return 'The raised fifth, '+name('♯5')+', gives this chord a sense of suspension. Hear it against the root before moving on.'
  if(!has('3')&&!has('♭3')){
    const suspended=has('4')?'4':has('2')?'2':undefined
    return suspended?'The '+suspended+' takes the place of the third. Listen to '+name(suspended)+' against the root for the open, suspended quality.':'Listen to the root and fifth together. The sound is open because the third that would define major or minor is absent.'
  }
  const third=has('♭3')?'♭3':'3'
  const base='Start with '+name(third)+' ('+third+'). It’s the note that gives the chord its '+(third==='♭3'?'minor':'major')+' color.'
  if(has('7'))return base+' Then listen for '+name('7')+' (7), a half step below the root, which can give even a resting chord a sense of tension.'
  if(has('9'))return base+' Listen for '+name('9')+' (9) as a color above the basic chord.'
  if(has('♭7'))return base+' The '+name('♭7')+' (♭7) can give the minor chord a softer, less final sound.'
  return base
}

export function harmonicRole(chord:Harmony, key:string, previous?:Harmony, next?:Harmony) {
  const interval=pc(chord.pitch-rootPitch(key))
  const dominant=chord.type.degrees.includes('3')&&chord.type.degrees.includes('♭7')
  if(previous?.pitch===chord.pitch&&previous.type.label===chord.type.label)
    return 'The harmony stays in place. Listen for a different bass note or fingering to change the feel without changing the chord.'
  if(interval===0){
    if(previous&&previous.pitch!==chord.pitch)return 'Back home. Listen for the release as '+harmonyName(previous)+' gives way to '+harmonyName(chord)+'. A seventh or ninth can leave some color in that resting sound.'
    return dominant?'This is home in the blues. The dominant seventh gives the resting chord some grit and keeps the groove moving.':'This chord sets up home. Remember its bass and the feeling of rest so you can recognize the return later.'
  }
  if(dominant&&next&&pc(next.pitch-chord.pitch)===5){
    const third=spelled(chord.root,chord.type)[chord.type.degrees.indexOf('3')]
    return 'The tension tightens here. This dominant points toward '+harmonyName(next)+'. Try '+third+' → '+next.root+' on its own to hear the half-step pull toward the next root.'
  }
  if(interval===7)return 'The fifth degree leans away from home. Listen for anticipation here and notice whether the next chord resolves it or takes a detour.'
  if(interval===9&&chord.type.degrees.includes('♭3'))return 'A softer turn. The relative minor shares notes with the major tonic, so the mood can shift while parts of the sound still feel familiar.'
  if(interval===5||interval===2)return 'The harmony moves away from home. Hear how this chord opens up space for the next one before the progression settles.'
  return 'A change of color. Listen for the new chord’s bass and any notes it keeps from the previous chord. Shared notes can make a surprising chord change feel connected.'
}

export function listenToTransition(from:Harmony,to:Harmony) {
  if(!from.notes.length||!to.notes.length)return 'One of these bars has no voicing with the current settings. Try widening the voicing filters to hear the connection.'
  const low=(notes:Note[])=>notes.reduce((a,b)=>a.midi<=b.midi?a:b)
  const bassFrom=low(from.notes),bassTo=low(to.notes)
  const bassText=bassFrom.midi===bassTo.midi
    ?'The bass stays on '+noteName(to,bassTo.midi)+octave(bassTo.midi)+'.'
    :'The bass moves '+(bassTo.midi>bassFrom.midi?'up':'down')+' from '+noteName(from,bassFrom.midi)+octave(bassFrom.midi)+' to '+noteName(to,bassTo.midi)+octave(bassTo.midi)+'.'
  const halfStep=from.notes.flatMap(a=>to.notes.filter(b=>b.string===a.string&&Math.abs(b.midi-a.midi)===1).map(b=>({a,b})))
    .sort((a,b)=>b.b.midi-a.b.midi)[0]
  if(halfStep){
    const {a,b}=halfStep
    return bassText+' Follow '+noteName(from,a.midi)+' → '+noteName(to,b.midi)+' on string '+(6-b.string)+'. It moves just one fret.'
  }
  const shared=from.notes.filter(a=>to.notes.some(b=>b.midi===a.midi)).sort((a,b)=>b.midi-a.midi)[0]
  if(shared)return bassText+' Listen for '+noteName(from,shared.midi)+octave(shared.midi)+' staying at the same pitch through the change.'
  return bassText+' Now follow the highest note and hear whether it moves in the same direction as the bass.'
}

const scalePrompts:Record<string,{from:string;to:string;text:string}>={
  'Minor pentatonic':{from:'1',to:'♭3',text:'Hear how the flat third gives the scale its minor character.'},
  'Major pentatonic':{from:'1',to:'3',text:'Hear the brighter major third against the root.'},
  Major:{from:'7',to:'1',text:'The seventh is only one fret below the root and can sound like it wants to land there.'},
  'Natural minor':{from:'♭6',to:'5',text:'The flat sixth falls a half step to the fifth. Notice how the darker color eases when it lands.'},
  'Minor blues':{from:'♭5',to:'5',text:'The blue note rubs against the fifth. Notice how moving one fret up changes the tension.'},
  'Major blues':{from:'♭3',to:'3',text:'Moving from the minor third to the major third gives the phrase a blues inflection.'},
  Dorian:{from:'♭3',to:'6',text:'The minor third keeps the minor feel while the natural sixth can lighten it.'},
  Mixolydian:{from:'♭7',to:'1',text:'The flat seventh sits a whole step away, giving the return a looser pull than the major scale’s seventh.'},
  Phrygian:{from:'♭2',to:'1',text:'The flat second presses down by a half step onto the root. Listen for that close, tense sound.'},
  Lydian:{from:'♯4',to:'5',text:'The raised fourth can feel suspended against the root. Listen to it move up a half step to the fifth.'},
}

export function scaleListening(root:string,type:Formula) {
  const prompt=scalePrompts[type.label]
  if(!prompt)return ''
  const notes=spelled(root,type)
  const from=notes[type.degrees.indexOf(prompt.from)]
  const to=notes[type.degrees.indexOf(prompt.to)]
  return 'Play '+from+' ('+prompt.from+') → '+to+' ('+prompt.to+'). '+prompt.text
}
