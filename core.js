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
  // 전주, 간주, 후주는 전, 간, 후로 적는다. Intro(8)처럼 뒤에 붙은 것은 그대로 둔다.
  const SHORT = { intro: '전', 전주: '전', inter: '간', interlude: '간', 간주: '간', outro: '후', 후주: '후' };
  const short = t => String(t).replace(/^(intro|interlude|inter|outro|전주|간주|후주)(?![a-z가-힣])/i, x => SHORT[x.toLowerCase()]);
  const form = s => (Array.isArray(s) ? s.join(' ') : s || '').split(/[\s,\-–—>→|]+/).filter(Boolean).map(short);

  // 구간 이름은 Intro, A~F, Inter, Outro. 예전 표기(I V1 PC C B Int O)로 저장된 곡은 A부터 차례로 바꾼다.
  const END = '(?=$|[×x*(.])', OLD = new RegExp('^(V\\d*|PC\\d*|I|Int|O)' + END, 'i'), NEW = new RegExp('^[ADEF]\\d*' + END, 'i');
  const SEC = new RegExp('^(V|PC|C|B)(\\d*)' + END + '(.*)$', 'i'), ENDS = new RegExp('^(Int|I|O)' + END + '(.*)$', 'i'), ENDN = { I: 'Intro', INT: 'Inter', O: 'Outro' };
  const heads = t => (t || '').split('\n').filter(l => /^#/.test(l)).map(l => l.replace(/^#+\s*/, '').split(/[\s,]+/)[0]).filter(Boolean);
  const letterMap = (t, m = {}) => {
    const has = new Set(t.map(x => SEC.exec(x)?.[1].toUpperCase())), out = { ...m }; let n = Object.keys(out).length;
    for (const k of ['V', 'PC', 'C', 'B']) if (has.has(k) && !out[k]) out[k] = 'ABCDEF'[n++];
    return out;
  };
  const rename = (t, m) => {
    const e = ENDS.exec(t); if (e) return ENDN[e[1].toUpperCase()] + e[2];
    const s = SEC.exec(t); if (!s) return t;
    const k = s[1].toUpperCase(); return m[k] + (k === 'V' ? '' : s[2]) + s[3];
  };
  const isOld = t => t.some(x => OLD.test(x)) && !t.some(x => NEW.test(x));
  const letters = s => {
    const t = [...form(s.form), ...heads(s.chart)]; if (!isOld(t)) return null;
    const m = letterMap(t), many = new Set(heads(s.chart).map(x => /^V(\d)/i.exec(x)?.[1]).filter(Boolean)).size > 1;
    s.form = form(s.form).map(x => rename(x, m)).join(' ');
    if (s.chart) s.chart = s.chart.split('\n').map(l => l.replace(/^(#+\s*)([^\s,]+)/, (_, h, x) => { const v = /^V(\d)/i.exec(x); return h + rename(x, m) + (many && v ? ` ${v[1]}절` : ''); })).join('\n');
    return m;
  };
  // 곡과 콘티를 함께 바꾸고, 바뀐 문서를 [모음, id]로 돌려준다
  const upgrade = ({ songs, contis }) => {
    const maps = Object.create(null), hit = [], str = v => typeof v === 'string';
    for (const [id, s] of Object.entries(songs || {})) if (s && typeof s === 'object' && (!s.form || str(s.form)) && (!s.chart || str(s.chart))) { const m = letters(s); if (m) { maps[id] = m; hit.push(['songs', id]); } }
    for (const [id, c] of Object.entries(contis || {})) {
      let on = false;
      for (const i of Array.isArray(c?.items) ? c.items : []) {
        if (!i || !str(i.form)) continue;
        const all = [...form(str(i.formAll) ? i.formAll : ''), ...form(i.form)];
        if (!all.length || !(isOld(all) || maps[i.song] && !all.some(x => NEW.test(x)))) continue;
        const m = letterMap(all, maps[i.song]);
        for (const f of ['form', 'formAll']) if (str(i[f])) i[f] = form(i[f]).map(x => rename(x, m)).join(' ');
        on = true;
      }
      if (on) hit.push(['contis', id]);
    }
    return hit;
  };
  // 절(A)이 악보의 절 수만큼 적혀 있으면 뺀 절의 A를 지운다. 앞이 A가 아니면 그 절에 딸린 구간도 함께 지운다.
  const cutForm = (f, all, drop) => {
    const t = form(f), A = x => /^A(?![a-wyz])/i.test(x || ''), L = x => /^[B-F](?![a-wyz])/i.test(x || '');
    if (t.filter(A).length !== all.length) return t.join(' ');
    const tail = new Set(), out = []; let i = t.findIndex(A), n = 0;
    while (A(t[i])) i++;
    while (L(t[i])) tail.add(t[i++][0].toUpperCase());
    for (i = 0; i < t.length; i++) {
      if (!A(t[i]) || !drop.includes(all[n++])) { out.push(t[i]); continue; }
      if (!A(out[out.length - 1])) while (L(t[i + 1]) && tail.has(t[i + 1][0].toUpperCase())) i++;
    }
    return out.join(' ');
  };
  return { short, letters, upgrade, cutForm, key, keysFor, shift, chord, chart, abc, abcKey, range, capo, semis, form, MAJ, MIN, isChord };
})();
