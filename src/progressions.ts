import type { Step } from './audio'
import type { Note } from './fretboard'
import { chords, pc, rootPitch, spell } from './theory'

type Bar = { numeral: string; offset: number; degree: string; quality: number }
const bar=(numeral:string,offset:number,degree:string,quality=0):Bar=>({numeral,offset,degree,quality})
const I=bar('I',0,'1'), ii=bar('ii',2,'2',1), iii=bar('iii',4,'3',1)
const IV=bar('IV',5,'4'), V=bar('V',7,'5'), vi=bar('vi',9,'6',1)
const i=bar('i',0,'1',1), iv=bar('iv',5,'4',1), v=bar('v',7,'5',1)
const bIII=bar('♭III',3,'♭3'), bVI=bar('♭VI',8,'♭6'), bVII=bar('♭VII',10,'♭7')
const II7=bar('II7',2,'2',9), III7=bar('III7',4,'3',9), VI7=bar('VI7',9,'6',9)
const I7=bar('I7',0,'1',9), IV7=bar('IV7',5,'4',9), V7=bar('V7',7,'5',9)
const Imaj7=bar('Imaj7',0,'1',7), IVmaj7=bar('IVmaj7',5,'4',7)
const ii7=bar('ii7',2,'2',8), iii7=bar('iii7',4,'3',8), vi7=bar('vi7',9,'6',8)
const im7=bar('i7',0,'1',8), ivm7=bar('iv7',5,'4',8), iim7b5=bar('iiø7',2,'2',16)

export const progressionCategories=['Pop & rock','Minor','Blues','Jazz & soul'] as const
type Genre=typeof progressionCategories[number]
const preset=(category:Genre,name:string,bars:Bar[],summary=bars.map(chord=>chord.numeral).join(' · '))=>({category,name,bars,summary})
export const progressions = [
  preset('Pop & rock','Four-chord pop',[I,V,vi,IV]),
  preset('Pop & rock','Doo-wop',[I,vi,IV,V]),
  preset('Pop & rock','Three-chord rock',[I,IV,V,IV]),
  preset('Pop & rock','Pop loop',[vi,IV,I,V]),
  preset('Pop & rock','Major turnaround',[I,vi,ii,V]),
  preset('Pop & rock','Mixolydian rock',[I,bVII,IV,I]),
  preset('Pop & rock','Borrowed minor IV',[I,IV,iv,I]),
  preset('Minor','Minor pop',[i,bVI,bIII,bVII]),
  preset('Minor','Descending minor',[i,bVII,bVI,V]),
  preset('Minor','Minor rock',[i,bVI,bVII,i]),
  preset('Minor','Minor cadence',[i,iv,V,i]),
  preset('Minor','Natural minor loop',[i,iv,v,i]),
  preset('Minor','Minor ballad',[i,bIII,iv,V]),
  preset('Blues','12-bar blues',[I7,I7,I7,I7,IV7,IV7,I7,I7,V7,IV7,I7,V7],'12 bars · I7, IV7, V7'),
  preset('Blues','Quick-change blues',[I7,IV7,I7,I7,IV7,IV7,I7,I7,V7,IV7,I7,V7],'12 bars · early IV7'),
  preset('Blues','Minor blues',[im7,im7,im7,im7,ivm7,ivm7,im7,im7,bVI,V7,im7,V7],'12 bars · minor tonic'),
  preset('Blues','Eight-bar blues',[I7,V7,IV7,IV7,I7,V7,I7,V7]),
  preset('Jazz & soul','Major ii–V–I',[ii7,V7,Imaj7]),
  preset('Jazz & soul','Minor ii–V–i',[iim7b5,V7,im7]),
  preset('Jazz & soul','Rhythm changes turnaround',[Imaj7,vi7,ii7,V7]),
  preset('Jazz & soul','Dominant turnaround',[Imaj7,VI7,II7,V7]),
  preset('Jazz & soul','Circle of fifths',[iii7,vi7,ii7,V7,Imaj7]),
  preset('Jazz & soul','Soul loop',[Imaj7,iii7,IVmaj7,ivm7]),
  preset('Jazz & soul','Ragtime dominants',[III7,VI7,II7,V7,I]),
]

export const progressionChords = (root:string, index:number) => progressions[index].bars.map(bar=>({
  numeral:bar.numeral,pitch:pc(rootPitch(root)+bar.offset),root:spell(root,bar.offset,bar.degree),type:chords[bar.quality],
}))

export type ProgressionPlayback='chords'|'arpeggio'

export function progressionPlayback(bars:{notes:Note[]}[], bpm:number, mode:ProgressionPlayback) {
  const barDuration=240/bpm
  const steps=bars.flatMap(({notes},marker):Step[]=>{
    const at=marker*barDuration
    if(mode==='chords'||!notes.length)return [{notes,at,duration:barDuration*.9,marker}]
    const ordered=[...notes].sort((a,b)=>a.midi-b.midi)
    const interval=barDuration/ordered.length
    return ordered.map((note,i)=>({notes:[note],at:at+i*interval,duration:interval*.9,marker}))
  })
  return {steps,duration:bars.length*barDuration}
}
