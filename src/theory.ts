export const pc = (n: number) => ((n % 12) + 12) % 12
export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const octave = (midi: number) => Math.floor(midi / 12) - 1
export const sharp = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ')
export const flat = 'C D♭ D E♭ E F G♭ G A♭ A B♭ B'.split(' ')
export const roots = sharp.flatMap((name, i) => flat[i] === name ? [name] : [name, flat[i]])
export const pitchName = (pitch: number, flats = false) => (flats ? flat : sharp)[pc(pitch)]
const letters = 'CDEFGAB'
const natural = [0, 2, 4, 5, 7, 9, 11]
export function rootPitch(name: string) {
  if (!/^[CDEFGAB](?:♯+|♭+)?$/.test(name)) return -1
  const offset = name[1] === '♭' ? 1-name.length : name.length-1
  return pc(natural[letters.indexOf(name[0])] + offset)
}
export function spell(root: string, interval: number, degree: string) {
  const letter = (letters.indexOf(root[0]) + Number(degree.replace(/[^0-9]/g, '')) - 1) % 7
  const offset = pc(rootPitch(root) + interval - natural[letter] + 6) - 6
  return letters[letter] + (offset < 0 ? '♭' : '♯').repeat(Math.abs(offset))
}
function formula(label: string, semitones: number[], degrees: string, suffix = '') {
  return { label, semitones, degrees: degrees.split(' '), suffix }
}
export const scales = [
  formula('Minor pentatonic', [0,3,5,7,10], '1 ♭3 4 5 ♭7'),
  formula('Major pentatonic', [0,2,4,7,9], '1 2 3 5 6'),
  formula('Major', [0,2,4,5,7,9,11], '1 2 3 4 5 6 7'),
  formula('Natural minor', [0,2,3,5,7,8,10], '1 2 ♭3 4 5 ♭6 ♭7'),
  formula('Minor blues', [0,3,5,6,7,10], '1 ♭3 4 ♭5 5 ♭7'),
  formula('Major blues', [0,2,3,4,7,9], '1 2 ♭3 3 5 6'),
  formula('Dorian', [0,2,3,5,7,9,10], '1 2 ♭3 4 5 6 ♭7'),
  formula('Mixolydian', [0,2,4,5,7,9,10], '1 2 3 4 5 6 ♭7'),
  formula('Phrygian', [0,1,3,5,7,8,10], '1 ♭2 ♭3 4 5 ♭6 ♭7'),
  formula('Lydian', [0,2,4,6,7,9,11], '1 2 3 ♯4 5 6 7'),
]
export const chords = [
  formula('Major', [0,4,7], '1 3 5'),
  formula('Minor', [0,3,7], '1 ♭3 5', 'm'),
  formula('Diminished', [0,3,6], '1 ♭3 ♭5', 'dim'),
  formula('Augmented', [0,4,8], '1 3 ♯5', 'aug'),
  formula('Sus2', [0,2,7], '1 2 5', 'sus2'),
  formula('Sus4', [0,5,7], '1 4 5', 'sus4'),
  formula('Add9', [0,4,7,14], '1 3 5 9', 'add9'),
  formula('Major 7', [0,4,7,11], '1 3 5 7', 'maj7'),
  formula('Minor 7', [0,3,7,10], '1 ♭3 5 ♭7', 'm7'),
  formula('Dominant 7', [0,4,7,10], '1 3 5 ♭7', '7'),
  formula('Minor 9', [0,3,7,10,14], '1 ♭3 5 ♭7 9', 'm9'),
  formula('Major 9', [0,4,7,11,14], '1 3 5 7 9', 'maj9'),
  formula('Dominant 9', [0,4,7,10,14], '1 3 5 ♭7 9', '9'),
  formula('Power chord', [0,7], '1 5', '5'),
  formula('Minor 6', [0,3,7,9], '1 ♭3 5 6', 'm6'),
  formula('Major 6', [0,4,7,9], '1 3 5 6', '6'),
  formula('Half-diminished 7', [0,3,6,10], '1 ♭3 ♭5 ♭7', 'm7♭5'),
  formula('Diminished 7', [0,3,6,9], '1 ♭3 ♭5 ♭♭7', 'dim7'),
  formula('Dominant 13', [0,4,7,10,14,21], '1 3 5 ♭7 9 13', '13'),
  formula('Minor major 7', [0,3,7,11], '1 ♭3 5 7', 'm(maj7)'),
  formula('Augmented major 7', [0,4,8,11], '1 3 ♯5 7', 'aug(maj7)'),
  formula('Dominant 7 sus4', [0,5,7,10], '1 4 5 ♭7', '7sus4'),
  formula('Dominant 7 flat 5', [0,4,6,10], '1 3 ♭5 ♭7', '7♭5'),
  formula('Dominant 7 sharp 5', [0,4,8,10], '1 3 ♯5 ♭7', '7♯5'),
  formula('Dominant 7 flat 9', [0,4,7,10,13], '1 3 5 ♭7 ♭9', '7♭9'),
  formula('Dominant 7 sharp 9', [0,4,7,10,15], '1 3 5 ♭7 ♯9', '7♯9'),
  formula('Dominant 9 sharp 11', [0,4,7,10,14,18], '1 3 5 ♭7 9 ♯11', '9♯11'),
  formula('Major 7 sharp 11', [0,4,7,11,18], '1 3 5 7 ♯11', 'maj7♯11'),
  formula('Minor 11', [0,3,7,10,14,17], '1 ♭3 5 ♭7 9 11', 'm11'),
  formula('Dominant 11', [0,4,7,10,14,17], '1 3 5 ♭7 9 11', '11'),
  formula('Major 13', [0,4,7,11,14,21], '1 3 5 7 9 13', 'maj13'),
  formula('Minor 13', [0,3,7,10,14,21], '1 ♭3 5 ♭7 9 13', 'm13'),
]
export type Formula = ReturnType<typeof formula>
export const tones = (root: number, type: Formula) => type.semitones.map(n => pc(root + n))
export const spelled = (root: string, type: Formula) => type.semitones.map((n, i) => spell(root, n, type.degrees[i]))
export const intervalName = (degree: string) => ({
  '1':'Root','♭2':'Minor second','2':'Major second','♭3':'Minor third','3':'Major third','4':'Perfect fourth',
  '♯4':'Augmented fourth','♭5':'Diminished fifth','5':'Perfect fifth','♯5':'Augmented fifth','♭6':'Minor sixth','6':'Major sixth',
  '♭♭7':'Diminished seventh','♭7':'Minor seventh','7':'Major seventh','9':'Major ninth','13':'Major thirteenth'
}[degree] ?? degree)
export function inversion(index: number) {
  return index === 0 ? 'Root position' : ['','First inversion','Second inversion','Third inversion','Fourth inversion','Fifth inversion'][index] ?? 'Non-chord bass'
}
export function detect(midi: number[], manual?: number) {
  const selected = [...new Set(midi.map(pc))]
  if (selected.length < 2) return []
  const bass = pc(Math.min(...midi))
  return (manual === undefined ? selected : [manual]).flatMap(root => chords.flatMap(type => {
    const pitches = tones(root, type)
    const missing = pitches.filter(n => !selected.includes(n))
    const extras = selected.filter(n => !pitches.includes(n))
    if (extras.length || missing.length > 1 || (missing.length && selected.length < 3)) return []
    const bassIndex = pitches.indexOf(bass)
    return [{ root, type, missing, bass, bassIndex }]
  })).sort((a,b) => a.missing.length - b.missing.length || Number(b.root === bass) - Number(a.root === bass))
}
export function chordsInScale(pitches: number[]) {
  return pitches.flatMap(root => chords.flatMap(type => {
    const all = tones(root,type)
    const present = all.filter(n => pitches.includes(n))
    const missing = all.filter(n => !pitches.includes(n))
    return !missing.length || (missing.length === 1 && present.length >= 2) ? [{ root, type, present, missing }] : []
  })).sort((a,b) => a.missing.length - b.missing.length)
}
export function containingScales(pitches: number[]) {
  return scales.flatMap((type,index) => sharp.flatMap((_,root) => pitches.every(n => tones(root,type).includes(n)) ? [{root,index,type}] : []))
}
