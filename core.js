// 음악 계산: 조옮김, 코드, 음역, 카포. 화면과 무관한 순수 함수만 둔다.
const Core = (() => {
  const LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11];
  const FIFTH = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
  const MODE = { '': 0, maj: 0, ion: 0, m: -3, min: -3, aeo: -3, dor: -2, phr: -4, lyd: 1, mix: -1, loc: -5 };
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const mod = (n, m) => ((n % m) + m) % m;
  const accStr = a => a > 0 ? '#'.repeat(a) : 'b'.repeat(-a);

  const note = s => {
    const m = /^([A-G])([#b♯♭]*)/.exec(s || '');
    if (!m) return null;
    let a = 0;
    for (const c of m[2]) a += c === '#' || c === '♯' ? 1 : -1;
    return { i: LET.indexOf(m[1]), a };
  };
  const pc = n => mod(NAT[n.i] + n.a, 12);

  // "G", "Em", "Bb major", "F# minor" → {root, minor, name}
  const key = s => {
    const m = /^\s*([A-Ga-g])\s*([#b♯♭]?)\s*(.*)$/.exec(s || '');
    if (!m) return null;
    const root = m[1].toUpperCase() + m[2].replace('♯', '#').replace('♭', 'b');
    const minor = /^(m(?!aj)|min|단)/i.test(m[3]) && !/^M(?!in)/.test(m[3]);
    return { root, minor, name: root + (minor ? 'm' : '') };
  };
  const keysFor = k => key(k)?.minor ? MIN : MAJ;

  // 조표: 음이름별 변화 (0=C … 6=B)
  const sig = (root, mode) => {
    const n = note(root);
    const f = FIFTH[LET[n.i]] + 7 * n.a + (MODE[mode] ?? 0);
    const out = [0, 0, 0, 0, 0, 0, 0], sh = 'FCGDAEB';
    for (let j = 0; j < Math.abs(f); j++)
      out[LET.indexOf(f > 0 ? sh[j % 7] : sh[6 - j % 7])] += f > 0 ? 1 : -1;
    return out;
  };

  // 두 키 사이의 간격: 반음 수(se)와 음이름 칸 수(st). 가까운 방향을 고른다.
  const shift = (from, to) => {
    const a = key(from), b = key(to);
    if (!a || !b) return { st: 0, se: 0, flat: false };
    const x = note(a.root), y = note(b.root);
    const se = mod(pc(y) - pc(x) + 6, 12) - 6;
    const up = mod(y.i - x.i, 7), want = se * 7 / 12;
    const st = Math.abs(up - want) <= Math.abs(up - 7 - want) ? up : up - 7;
    const f = FIFTH[LET[y.i]] + 7 * y.a + (b.minor ? -3 : 0);
    return { st, se, flat: f < 0 };
  };

  const moveName = (s, sh) => {
    const n = note(s);
    if (!n) return s;
    const p = mod(pc(n) + sh.se, 12), i = mod(n.i + sh.st, 7);
    const a = mod(p - NAT[i] + 6, 12) - 6;
    return Math.abs(a) > 1 ? (sh.flat ? FLAT : SHARP)[p] : LET[i] + accStr(a);
  };

  const chord = (c, sh) => {
    if (!sh.se && !sh.st) return c;
    return c.replace(/^(\(?)([A-G][#b♯♭]?)/, (_, p, r) => p + moveName(r, sh))
            .replace(/\/([A-G][#b♯♭]?)(?=\)?$)/, (_, r) => '/' + moveName(r, sh));
  };
  const isChord = c => /^\(?[A-G][#b♯♭]?(maj|min|dim|aug|sus|add|omit|no|alt|m|M|[0-9]|[+°ø△()#b♯♭,.\-]|\/[A-G0-9][#b♯♭]?)*$/.test(c);
  const chart = (t, sh) => (t || '').replace(/\[([^\]\n]+)\]/g, (m, c) => isChord(c) ? '[' + chord(c, sh) + ']' : m);

  const parseK = v => {
    const m = /^\s*([A-G][#b]?)\s*([A-Za-z]*)/.exec(v);
    if (!m) return null;
    const mode = /^m$/i.test(m[2]) ? 'm' : m[2].slice(0, 3).toLowerCase();
    return { root: m[1], mode: mode in MODE ? mode : '', rest: v.slice(m[0].length), raw: m[2] };
  };
  const TOK = /"[^"]*"|![^!]*!|\[[A-Za-z]:[^\]]*\]|%.*|([_^=]*)([A-Ga-g])([,']*)|[\s\S]/g;
  const ACC = { '': null, '=': 0, '^': 1, '^^': 2, '_': -1, '__': -2 };
  const ACCS = { 0: '=', 1: '^', 2: '^^', '-1': '_', '-2': '__' };

  // ABC 전체를 훑으며 음표마다 fn을 부르고, 조옮김한 ABC를 돌려준다.
  const walk = (abc, sh, seen) => {
    let cur = sig('C', ''), next = cur, body = false;
    const setK = v => {
      const k = parseK(v);
      if (!k) return v;
      const root = moveName(k.root, sh);
      cur = sig(k.root, k.mode); next = sig(root, k.mode);
      return root + k.raw + k.rest;
    };
    return (abc || '').split('\n').map(line => {
      const h = /^([A-Za-z]):(.*)$/.exec(line);
      if (h) {
        if (h[1] !== 'K') return line;
        body = true;
        return 'K:' + setK(h[2]);
      }
      if (!body || line.startsWith('%')) return line;
      return line.replace(TOK, (m, ac, l, oc) => {
        if (m[0] === '"') return /^"[\^_<>@]/.test(m) ? m : '"' + chord(m.slice(1, -1), sh) + '"';
        if (/^\[K:/.test(m)) return '[K:' + setK(m.slice(3, -1)) + ']';
        if (!l) return m;
        const low = l >= 'a', i = LET.indexOf(l.toUpperCase());
        const d = i + (low ? 7 : 0) + 7 * (oc.split("'").length - 1) - 7 * (oc.split(',').length - 1);
        const given = ACC[ac] ?? null, alt = given ?? cur[i];
        seen?.(60 + 12 * Math.floor(d / 7) + NAT[i] + alt + sh.se);
        const e = d + sh.st, j = mod(e, 7), o = Math.floor(e / 7);
        let acc = '';
        if (given !== null) acc = ACCS[Math.max(-2, Math.min(2, next[j] + given - cur[i]))];
        return acc + (o >= 1 ? LET[j].toLowerCase() + "'".repeat(o - 1) : LET[j] + ','.repeat(-o));
      });
    }).join('\n');
  };
  const abc = (t, sh) => walk(t, sh);
  const abcKey = t => { const m = /^K:\s*(.*)$/m.exec(t || ''); const k = m && parseK(m[1]); return k ? key(k.root + (k.mode === 'm' || k.mode === 'min' ? 'm' : '')).name : null; };
  const range = (t, sh) => {
    let lo = 999, hi = -999;
    walk(t, sh, p => { lo = Math.min(lo, p); hi = Math.max(hi, p); });
    if (hi < 0) return null;
    const nm = p => (sh.flat ? FLAT : SHARP)[mod(p, 12)] + (Math.floor(p / 12) - 1);
    return { lo, hi, text: nm(lo) + '–' + nm(hi) };
  };

  const capo = k => {
    const t = key(k);
    if (!t) return null;
    const open = t.minor ? ['Em', 'Am', 'Dm'] : ['G', 'C', 'D', 'E', 'A'];
    if (open.includes(t.name)) return null;
    const all = open.map(s => ({ shape: s, fret: mod(pc(note(t.root)) - pc(note(s)), 12) })).filter(c => c.fret > 0 && c.fret < 5);
    return all[0] || null; // 흔히 쓰는 폼 순서대로
  };
  const semis = (k, n) => {
    const a = key(k), list = keysFor(k), p = mod(pc(note(a.root)) + n, 12);
    return list.find(x => pc(note(key(x).root)) === p);
  };
  const form = s => (Array.isArray(s) ? s.join(' ') : s || '').split(/[\s,\-–—>→|]+/).filter(Boolean);

  return { key, keysFor, shift, chord, chart, abc, abcKey, range, capo, semis, form, MAJ, MIN, isChord };
})();
