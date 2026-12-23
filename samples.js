// 예시 곡: 곡과 영어 가사 모두 저작권이 만료된 찬송가.
const SAMPLES = {
  'pd-holy': {
    title: '거룩 거룩 거룩', artist: 'J. B. Dykes, 1861 (예시 곡)', key: 'D', meter: '4/4', bpm: 88,
    form: 'Intro A A Outro',
    chart: `# A 1절
[D]Holy, [D]holy, [D]holy! [G]Lord God Al[D]mighty!
[D]Early in the [Bm]morn[D]ing our [E7]song shall rise to [A]Thee
[D]Holy, [D]holy, [D]holy! [G]Merciful and [D]mighty!
[D]God in three [G]Per[D]sons, [Em]blessed [A7]Trini[D]ty!
# A 2절
[D]Holy, [D]holy, [D]holy! [G]All the saints a[D]dore Thee
[D]Casting down their [Bm]gold[D]en crowns a[E7]round the glassy [A]sea
[D]Cherubim and [D]seraphim [G]falling down be[D]fore Thee
[D]Which wert, and [G]art, and [D]ever[Em]more [A7]shalt [D]be`,
    abc: `X:1
M:4/4
L:1/8
K:D
"D"D2 D2 F2 F2 | A4 A4 | "G"B4 B2 B2 | "D"A4 F4 |
w: Ho-ly, ho-ly, ho-ly! Lord God Al-might-y!
"D"A3 A A2 A2 | "Bm"d4 "D"c2 A2 | "E7"E2 A2 B3 A | "A"A8 |
w: Ear-ly in the morn-ing our song shall rise to Thee
"D"D2 D2 F2 F2 | A4 A4 | "G"B3 B B2 B2 | "D"A4 F4 |
w: Ho-ly, ho-ly, ho-ly! Mer-ci-ful and might-y!
"D"d4 A2 A2 | "G"B4 "D"F4 | "Em"G2 E2 "A7"E3 D | "D"D8 |]
w: God in three Per-sons, bless-ed Trin-i-ty!`
  },
  'pd-grace': {
    title: '나 같은 죄인 살리신', artist: 'New Britain, 1829 (예시 곡)', key: 'G', meter: '3/4', bpm: 76,
    form: 'Intro A Inter A Outro',
    chart: `# A 1절
A[G]mazing grace! How [C]sweet the [G]sound
That [G]saved a wretch like [D]me!
I [G]once was lost, but [C]now am [G]found
Was [Em]blind, but [D]now I [G]see
# A 2절
'Twas [G]grace that taught my [C]heart to [G]fear
And [G]grace my fears re[D]lieved
How [G]precious did that [C]grace ap[G]pear
The [Em]hour I [D]first be[G]lieved`,
    abc: `X:1
M:3/4
L:1/8
K:G
D2 | "G"G4 (BG) | B4 A2 | "C"G4 E2 | "G"D4 D2 |
w: A-ma-zing_ grace! How sweet the sound That
"G"G4 (BG) | B4 A2 | "D"d6- | d4 B2 |
w: saved a_ wretch like me!_ I
"G"d4 (BG) | B4 A2 | "C"G4 E2 | "G"D4 D2 |
w: once was_ lost, but now am found Was
"Em"G4 (BG) | "D"B4 A2 | "G"G6- | G4 |]
w: blind, but_ now I see_`
  },
  'pd-doxology': {
    title: '만복의 근원 하나님', artist: 'Old 100th, 1551 (예시 곡)', key: 'G', meter: '4/4', bpm: 72,
    form: 'A A',
    chart: `# A
[G]Praise God, [D]from [Em]whom all [Bm]bless[Em]ings [D]flow
[G]Praise [G]Him, all [D]crea[G]tures [C]here be[D]low
[G]Praise [D]Him a[G]bove, ye [D]heav'n[Em]ly [D]host
[G]Praise Father, [Em]Son, and [Am]Ho[D]ly [G]Ghost`,
    abc: `X:1
M:4/4
L:1/8
K:G
"G"G2 | G2 "D"F2 "Em"E2 "Bm"D2 | "Em"G2 "D"A2 "G"B2
w: Praise God, from whom all bless-ings flow
"G"B2 | B2 "D"B2 "G"A2 G2 | "C"c2 "G"B2 "D"A2
w: Praise Him, all crea-tures here be-low
"G"G2 | "D"A2 "G"B2 "D"A2 "G"G2 | "Em"E2 "D"F2 "G"G2
w: Praise Him a-bove, ye heav'n-ly host
"G"d2 | B2 G2 "Am"A2 "C"c2 | "G"B2 "D"A2 "G"G2 |]
w: Praise Fa-ther, Son, and Ho-ly Ghost`
  }
};
