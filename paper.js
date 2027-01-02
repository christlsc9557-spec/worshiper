// A4 콘티 그리기. 화면 미리보기와 PDF가 같은 그림을 쓴다.
const Paper = (() => {
  const FONT = '"IBM Plex Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const INK = '#1b1416', SOFT = '#6f6266', WINE = '#6a1733', MARK = '#ffd94a', LINE = '#cfc4c7';
  // 파트마다 다른 색. 검은 글자가 잘 보이는 밝은 색만 쓴다. A1, B×2도 같은 파트의 색이다. 전, 간, 후는 회색
  const TINT = { A: '#ffd94a', B: '#8ecbff', C: '#ffa498', D: '#b2e272', E: '#d2b4ff', F: '#ffbd6b', BIS: '#86e0d3' };
  const tint = t => TINT[(/^([A-F])(?![a-wyz])/i.exec(t) || /^(bis)(?![a-z])/i.exec(t))?.[1].toUpperCase()] || '#ddd4d7';
  // 용지 설정. 길이는 mm로 저장하고 96dpi 픽셀로 바꿔 그린다.
  const MM = 96 / 25.4, SIZE = { A4: [210, 297], A3: [297, 420] };
  const BASE = { paper: 'A3', land: true, per: 4, cols: 0, size: 100, text: 100, margin: 5, gap: 5, mv: 1 };
  const OLD = { one: { paper: 'A4', land: false, per: 1 }, two: { paper: 'A4', land: false, per: 2 }, wide: { paper: 'A4', land: true, per: 2 }, four: { paper: 'A4', land: false, per: 4 } };
  // mv가 없는 콘티는 여백을 줄이기 전에 만든 것이라, 예전 기본 여백(10, 8)이면 새 기본값으로 읽는다
  const page = ct => { const p = { ...BASE, ...(ct.page || OLD[ct.layout] || {}) }; if (ct.page && !ct.page.mv) { if (p.margin === 10) p.margin = BASE.margin; if (p.gap === 8) p.gap = BASE.gap; } return p; };
  const colsOf = p => Math.min(p.per, p.cols || (p.land ? (p.per > 4 ? 3 : p.per > 1 ? 2 : 1) : p.per > 3 ? 2 : 1));
  const SCALE = 2, staffCache = new Map();
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // 구간 표시(P:)는 다음 보표 줄의 앞에 [P:A] 꼴로 모은다. K: 앞의 P:는 연주 순서라서 뺀다.
  const clean = abc => {
    let body = false, part = '';
    return abc.split('\n').filter(l => !/^([TCQSRNZOABH]):/.test(l) && !/^%%/.test(l) && l.trim()).flatMap(l => {
      if (/^P:/.test(l)) { if (body) part = '[P:' + Core.short(l.slice(2).trim()) + ']'; return []; }
      if (/^K:/.test(l)) body = true;
      l = l.replace(/\[P:([^\]]*)\]/g, (_, p) => '[P:' + Core.short(p.trim()) + ']');
      if (part && !/^([A-Za-z]:|%)/.test(l)) { l = part + l; part = ''; }
      return [l];
    }).join('\n');
  };
  // 어른들이 보기 쉽게 코드와 가사를 음표보다 크게 적는다. t는 글자 크기 배율이다.
  const CHORD = 23, LYRIC = 21;
  // 영어 낱말 뒤에 띄어 쓸 자리를 남겨, 음표가 촘촘해도 낱말끼리 붙지 않게 한다.
  // 빈칸은 abcjs가 지우므로 폭이 같은 글자(ı)로 자리를 잡고, 그린 뒤에 빈칸으로 바꾼다
  const airy = abc => abc.split('\n').map(l => /^w:/.test(l) ? 'w:' + l.slice(2).replace(/([A-Za-z'’][,.!?;:"”)]*)(?=\s|$)/g, '$1\u0131') : l).join('\n');
  // 구간 표시는 그 구간 첫 가사의 왼쪽에 그린다. 가사가 없는 구간(전주 등)만 음자리표 위에 그린다.
  // spots: 보표 줄마다 [이름, 첫 가사가 붙은 음표의 차례, 몇째 절 줄], at: 음자리표 위에 그릴 이름
  const HEADP = /^(\s*(?:\|?[|:]+\s*)?(?:\[\d[\d,.-]*\s*)?(?:\[[KLM]:[^\]]*\]\s*)*)\[P:([^\]]*)\]/, isNote = s => /^(\[[^\]:]*\]|[\^_=]*[A-Ga-g])/.test(s);
  const TAG = { h: 35, f: 30, small: 21, pad: 7, gap: 5 }, tagWide = name => (name.length > 2 ? name.length * TAG.small * .56 : [...name].reduce((t, c) => t + (c > '\u1100' ? .95 : .72), 0) * TAG.f) + TAG.pad * 2;
  const liftParts = abc => {
    const at = {}, spots = []; if (!abc.includes('[P:') || /\\\s*$/m.test(abc)) return { abc, at, spots };
    const L = abc.split('\n'); let n = -1;
    L.forEach((l, y) => {
      if (/^([A-Za-z]:|%)/.test(l)) return; n++; if (!l.includes('[P:')) return;
      const W = []; for (let k = y + 1; k < L.length && /^w:/.test(L[k]); k++) W.push(k);
      const words = W.map(k => spread(l, L[k].slice(2))), P = []; let c = 0;
      for (const m of l.matchAll(TOK)) if (/^\[P:/.test(m[0])) P.push({ name: m[0].slice(3, -1).trim(), n: c, raw: m[0] }); else if (isNote(m[0])) c++;
      P.forEach((p, i) => {
        const to = P[i + 1]?.n ?? c; let hit = null;
        for (let j = p.n; j < to && !hit; j++) { const v = words.findIndex(w => w[j] && !/^[*_-]$/.test(w[j])); if (v >= 0) hit = [j, v]; }
        if (!hit) return;
        const [j, v] = hit; l = l.replace(p.raw, ''); spots.push({ line: n, name: p.name, j, v });
        // 가사 사이에 들어가면 표시가 들어갈 만큼 가사 칸을 넓힌다. 줄 맨 앞은 음자리표 아래가 비어 있어 모자란 만큼만 넓힌다.
        const need = tagWide(p.name) + TAG.gap; words[v][j] = '\u0131'.repeat(Math.max(1, Math.round((j ? need * 1.7 : (need - 30) * 2) / (LYRIC * .278)))) + words[v][j];
      });
      W.forEach((k, v) => { L[k] = 'w: ' + words[v].join(' '); });
      L[y] = l.replace(HEADP, (_, a, p) => { at[n] = p; return a; });
    });
    return { at, spots, abc: L.join('\n') };
  };
  const NS = 'http://www.w3.org/2000/svg';
  const drawParts = (svg, P, tune, px) => {
    const box = (x, y, w, h, before, name) => { const r = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({ x, y, width: w, height: h, fill: tint(name), stroke: 'none' })) r.setAttribute(k, v); before.before(r); };
    const chip = (name, place) => {
      const t = document.createElementNS(NS, 'text'), f = px(name.length > 2 ? TAG.small : TAG.f), h = px(TAG.h);
      for (const [k, v] of Object.entries({ 'font-family': 'Arial', 'font-size': f, 'font-weight': 'bold', fill: INK, stroke: 'none' })) t.setAttribute(k, v);
      t.textContent = name; svg.append(t); const w = t.getBBox().width + px(TAG.pad) * 2, [x, y] = place(w, h);
      t.setAttribute('x', x + px(TAG.pad)); t.setAttribute('y', y + h / 2 + f * .36); box(x, y, w, h, t, name);
    };
    for (const t of svg.querySelectorAll('text.abcjs-part')) { const b = t.getBBox(); box(b.x - px(5), b.y - 1, b.width + px(10), b.height + 1, t, t.textContent.trim()); }
    const S = [...svg.querySelectorAll('.abcjs-staff')].map(g => g.getBBox()).sort((a, b) => a.y - b.y), O = svg.getBoundingClientRect(), rows = (tune?.lines || []).filter(l => l.staff);
    for (const [n, name] of Object.entries(P.at)) if (S[n]) chip(name, (w, h) => [S[n].x, S[n].y - h - 9]);
    for (const { line, name, j, v } of P.spots) {
      const g = rows[line]?.staff[0].voices[0].filter(e => e.pitches)[j]?.abselem?.children.find(c => c.type === 'lyric')?.graphelem; if (!g) continue;
      const T = g.querySelectorAll('tspan').length ? [...g.querySelectorAll('tspan')] : [g], me = T[v] || T[0], wide = me.textContent.startsWith('\u0131');
      if (wide) me.textContent = me.textContent.replace(/^\u0131+/, '');
      if (wide && j) { for (const e of new Set([g, ...T])) if (e.hasAttribute('x')) e.setAttribute('x', +e.getAttribute('x') + px((tagWide(name) + TAG.gap) * .15)); }
      const R = T.filter(e => e.textContent.trim()).map(e => e.getBoundingClientRect()), left = Math.min(...R.map(r => r.left)) - O.left, r = me.getBoundingClientRect();
      chip(name, (w, h) => [Math.max(0, left - px(TAG.gap) - w), R.length > 1 ? r.top - O.top - 2 : r.top - O.top + (r.height - h) / 2]);
    }
  };
  const engrave = (abc, width, sep = 46, t = 1) => {
    const px = n => Math.round(n * t);
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-9999px;top:0;width:' + width + 'px';
    document.body.append(box);
    let tune = null; const P = liftParts(clean(abc));
    try {
      tune = ABCJS.renderAbc(box, airy(P.abc), {
        add_classes: true,
        staffwidth: width, paddingleft: 4, paddingright: 4, paddingtop: 6, paddingbottom: 6,
        format: { stretchlast: true, staffsep: sep, gchordfont: `Arial ${px(CHORD)} bold`, vocalfont: `Arial ${px(LYRIC)} bold`, partsfont: `Arial ${px(27)} bold` }
      })[0];
    } catch (e) { console.warn('engrave', e); }
    const svg = box.querySelector('svg');
    let out = null;
    if (svg) {
      drawParts(svg, P, tune, px);
      const W = document.createTreeWalker(svg, NodeFilter.SHOW_TEXT); while (W.nextNode()) if (W.currentNode.data.includes('\u0131')) W.currentNode.data = W.currentNode.data.replace(/\u0131/g, '\u00a0');
      const r = svg.getBoundingClientRect();
      const w = parseFloat(svg.getAttribute('width')) || r.width; let h = parseFloat(svg.getAttribute('height')) || r.height;
      // 위아래의 빈 곳을 잘라 그만큼 악보를 크게 그린다
      const b = svg.getBBox(), y0 = b.y - 2, y1 = Math.min(h, b.y + b.height + 3);
      if (y1 - y0 > 20) { h = y1 - y0; svg.setAttribute('viewBox', `0 ${y0} ${w} ${h}`); }
      svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      svg.setAttribute('width', w); svg.setAttribute('height', h);
      svg.style.cssText = 'color:' + INK;
      out = { w, h, src: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg)) };
    }
    box.remove();
    return { out, tune };
  };
  const staff = async (abc, width, sep = 46, t = 1) => {
    const k = width + '|' + sep + '|' + t + '|' + abc;
    if (!staffCache.has(k)) {
      if (staffCache.size > 60) staffCache.clear();
      staffCache.set(k, (async () => {
        const { out } = engrave(abc, width, sep, t);
        return out ? { img: await loadImg(out.src), w: out.w, h: out.h } : null;
      })());
    }
    return staffCache.get(k);
  };

  // 악보를 마디로 나눈다. 가사 음절도 마디마다 나눠 줄을 바꿔도 음표 아래에 그대로 붙는다.
  const TOK = /"[^"]*"|![^!\s][^!]*!|\{[^}]*\}|\[[A-Za-z]:[^\]]*\]|\[\d[\d,.-]*|(\[\||:*\|+[\]:|]*|::)(\d[\d,.-]*)?|\[[^\]|]*\]|[\^_=]*[A-Ga-g][,']*|[\s\S]/g;
  const barsOf = abc => {
    const head = [], lines = []; let field = '';
    for (const l of clean(abc).split('\n')) {
      if (/^%/.test(l)) continue;
      if (/^V:|\[V:|&/.test(l)) return null;
      if (/^w:/.test(l)) { if (!lines.length) return null; lines[lines.length - 1].w.push(l.slice(2)); }
      else if (/^[A-Za-z]:/.test(l)) { if (lines.length) field += '[' + l.trim() + ']'; else head.push(l); }
      else { lines.push({ m: field + l.replace(/\\\s*$/, ''), w: [] }); field = ''; }
    }
    const bars = []; let pre = '', part = '';
    for (const l of lines) {
      const own = []; let b = null; const open = () => b || (b = { pre, part, mid: [], m: '', bar: '', n: 0, k: 0, w: [] }, pre = part = '', b);
      for (const t of l.m.matchAll(TOK)) {
        const s = t[0];
        if (t[1]) {
          const again = /:$/.test(t[1]) || t[1] === '::', end = /^:/.test(t[1]);
          if (b?.m.trim()) { b.bar = again ? (end ? ':|' : '|') : t[1]; own.push(b); } else if (b) pre = b.pre;
          if (again) pre = '|:'; b = null;
          if (t[2]) pre += '[' + t[2] + ' ';
          continue;
        }
        if (/^\[P:/.test(s)) { const p = s.slice(3, -1).trim(); if (!b) part = p; else if (!b.n) b.part ||= p; else { b.mid.push([b.n, p]); b.m += s; } continue; }
        if (!b && !s.trim()) continue;
        open().m += s;
        if (/^(\[[^\]:]*\]|[\^_=]*[A-Ga-g])/.test(s)) b.n++;
        if (/^([\^_=]*[A-Ga-gxz]|\[[^\]:]*\])/.test(s)) b.k++;
      }
      if (b?.m.trim()) own.push(b);
      if (!own.length) continue;
      l.w.forEach((line, v) => {
        const q = line.match(/[^\s\-_*|]+-?|[-_*|]/g) || []; let i = 0;
        for (const b of own) {
          const got = [];
          while (got.length < b.n && i < q.length && q[i] !== '|') got.push(q[i++]);
          if (q[i] === '|') i++;
          b.w[v] = got.some(x => x !== '*') ? [...got, ...Array(b.n - got.length).fill('*')].join(' ') : '';
        }
      });
      own[own.length - 1].brk = true; bars.push(...own);
    }
    return bars.length > 1 ? { head, bars, lines: lines.length } : null;
  };
  const barLine = part => {
    const out = [part.map(b => b.pre + (b.part ? `[P:${b.part}]` : '') + b.m.trim() + ' ' + b.bar).join(' ')], vs = Math.max(...part.map(b => b.w.length));
    for (let v = 0; v < vs; v++) if (part.some(b => b.w[v])) out.push('w: ' + part.map(b => b.w[v] || Array(b.n).fill('*').join(' ')).filter(Boolean).join(' '));
    return out;
  };
  // 고른 마디만 남긴다. 빠진 마디에서 바뀐 조와 박자는 다음 마디로 넘긴다. 마디 수가 달라졌으면(악보를 고쳤으면) 자르지 않는다.
  const FIELD = /\[([KLM]):[^\]]*\]/g;
  const pickBars = (abc, cut) => {
    const T = cut?.keep?.length ? barsOf(abc || '') : null; if (!T || T.bars.length !== cut.n) return abc;
    const on = new Set(cut.keep), out = [...T.head], per = T.bars.length / T.lines / 2; let row = [], held = {}, part = '';
    T.bars.forEach((b, i) => {
      if (on.has(i)) { const f = Object.values(held).join(''); held = {}; row.push({ ...b, m: f + b.m, part: b.part || part }); part = ''; }
      else if (part = b.mid[b.mid.length - 1]?.[1] || b.part || part, true) for (const m of b.m.matchAll(FIELD)) held[m[1]] = m[0];
      if (b.brk && row.length >= per) { out.push(...barLine(row)); row = []; }
    });
    if (row.length) out.push(...barLine(row));
    return out.length > T.head.length ? out.join('\n') : abc;
  };
  // 구간 이름 { 자리: 이름 }. 자리는 마디 번호이고, 마디 중간의 음표에서 시작하면 '마디.음표'다.
  const partsOf = abc => Object.fromEntries((barsOf(abc || '')?.bars || []).flatMap((b, i) => [...(b.part ? [[i, b.part]] : []), ...b.mid.map(([n, p]) => [i + '.' + n, p])]));
  // 구간 이름을 악보 글(ABC)에 적어 넣는다. 다른 글자는 건드리지 않는다.
  const setParts = (abc, at) => {
    const T = barsOf(abc || ''); if (!T) return abc;
    const spots = []; let body = false;
    const L = abc.split('\n').filter(l => { if (/^K:/.test(l)) body = true; return !(body && /^P:/.test(l)); }).map((l, y) => {
      if (/^([A-Za-z]:|%)/.test(l) || !l.trim()) return l;
      l = l.replace(/\[P:[^\]]*\]/g, ''); let b = null, lead = -1; // lead: 음표 앞의 코드, 꾸밈표, 이음줄이 시작한 곳
      const end = () => { if (b) spots.push(b); b = null; lead = -1; };
      for (const t of l.replace(/\\\s*$/, '').matchAll(TOK)) {
        const s = t[0]; if (t[1]) { end(); continue; }
        if (!b) { if (!s.trim()) continue; b = { y, x: t.index, notes: [] }; }
        if (isNote(s)) { b.notes.push(lead < 0 ? t.index : lead); lead = -1; }
        else if (/^(["!({]|\[[A-Za-z]:)/.test(s)) { if (lead < 0) lead = t.index; }
        else if (s.trim() && !(lead >= 0 && /[\d:]/.test(s))) lead = -1;
      }
      end(); return l;
    });
    if (spots.length !== T.bars.length) return null;
    const put = Object.entries(at).flatMap(([k, name]) => { const [i, n] = k.split('.').map(Number), s = spots[i], x = n === undefined ? s?.x : s?.notes[n]; return x === undefined ? [] : [[s.y, x, name]]; });
    for (const [y, x, name] of put.sort((a, b) => b[0] - a[0] || b[1] - a[1])) L[y] = L[y].slice(0, x) + `[P:${name}]` + L[y].slice(x);
    return L.join('\n');
  };
  const syllable = w => w && !/^[*_-]$/.test(w);
  // 마디 안에서 가사가 붙은 음표의 차례
  const sungAt = b => { const W = b.w.filter(Boolean).map(w => w.split(' ')); return Array.from({ length: b.n }, (_, n) => n).filter(n => W.some(w => syllable(w[n]))); };
  // 코드+가사의 "# A" 구간 첫 가사를 오선보 가사에서 찾아 구간이 시작하는 글자를 짐작한다
  const guessParts = (abc, chart) => {
    const T = barsOf(abc || ''), at = {}; if (!T) return at;
    const norm = s => s.replace(/^\d+\.~?/, '').replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase(), V = [];
    for (let v = 0, max = Math.max(...T.bars.map(b => b.w.length)); v < max; v++) { let s = ''; const from = []; T.bars.forEach((b, i) => (b.w[v] || '').split(' ').forEach((w, n) => { if (syllable(w)) for (const c of norm(w)) { s += c; from.push([i, n]); } })); V.push({ s, from, pos: 0 }); }
    const secs = []; for (const l of (chart || '').split('\n')) { const h = /^#+\s*([^\s,]+)/.exec(l); if (h) secs.push({ t: h[1], s: '' }); else if (secs.length) secs[secs.length - 1].s += norm(l.replace(/\[[^\]]*\]/g, '').trim()); }
    const done = new Set();
    for (const { t, s } of secs) {
      let hit = null;
      for (const n of [10, 7, 5, 4]) { if (s.length < Math.min(n, 4) || hit) continue; const key = s.slice(0, n); for (const v of V) { let p = v.s.indexOf(key, v.pos); if (p < 0) p = v.s.indexOf(key); if (p >= 0) { hit = [v, p]; break; } } }
      if (!hit) continue;
      const [v, p] = hit, [i, n] = v.from[p], key = sungAt(T.bars[i])[0] === n ? String(i) : i + '.' + n; v.pos = p + 1;
      if (!done.has(key)) { done.add(key); at[key] = Core.short(t).slice(0, 8); }
    }
    const first = Math.min(...Object.keys(at).map(parseFloat)); if (/^전(?![가-힣])/.test(Core.short(secs[0]?.t || '')) && !secs[0].s && first >= 2 && first < 1e9) at[0] = '전';
    return at;
  };
  // 자르기 화면용. 보표를 한 단씩 그리고 마디마다 가로 자리를 0~1로 알려 준다.
  const strips = (abc, width = 760) => {
    const T = barsOf(abc || ''); if (!T) return null;
    const lines = []; let row = [], held = {};
    T.bars.forEach((b, i) => {
      row.push({ b, i }); if (!b.brk) return;
      const head = lines.length && T.head.some(l => /^L:/.test(l)) ? T.head.map(l => /^M:/.test(l) ? 'M:none' : l) : T.head;
      const { out, tune } = engrave([...head, ...barLine(row.map((r, j) => j ? r.b : { ...r.b, m: Object.values(held).join('') + r.b.m }))].join('\n'), width);
      for (const r of row) for (const m of r.b.m.matchAll(FIELD)) held[m[1]] = m[0];
      if (out) {
        const xs = [], heads = []; let from = null, any = false;
        for (const l of tune?.lines || []) for (const e of l.staff?.[0]?.voices?.[0] || []) {
          const x = e.abselem?.x; if (typeof x !== 'number') continue;
          if (e.el_type === 'note') { from ??= x - 12; any = true; if (e.pitches) heads.push(x); } else if (e.el_type === 'bar' && any) { xs.push(x + (e.abselem.w || 0)); any = false; }
        }
        if (any) xs.push(out.w);
        const sum = row.reduce((t, r) => t + r.b.k + 1, 0); let at = 0;
        const edge = xs.length === row.length ? [Math.max(0, from), ...xs] : [0, ...row.map(r => (at += r.b.k + 1) / sum * out.w)];
        let c = 0; const starts = row.map(r => (c += r.b.n) - r.b.n);
        lines.push({ ...out, bars: row.map((r, j) => ({ i: r.i, sung: sungAt(r.b).map(n => [n, (heads[starts[j] + n] ?? edge[j]) / out.w]), x: edge[j] / out.w, w: (Math.min(out.w, edge[j + 1]) - edge[j]) / out.w })) });
      }
      row = [];
    });
    return lines.length ? { lines, n: T.bars.length } : null;
  };
  // 절 고르기. 보표 한 단 아래의 w: 줄이 차례로 1절, 2절, …이다.
  const systems = L => { const out = []; L.forEach((l, i) => { if (/^w:/.test(l)) out[out.length - 1]?.w.push(i); else if (l.trim() && !/^([A-Za-z]:|%)/.test(l)) out.push({ i, w: [] }); }); return out; };
  const verses = abc => Math.max(0, ...systems((abc || '').split('\n')).map(s => s.w.length));
  // 가사 한 줄을 음표마다 한 칸으로 편다. 빈 칸은 *
  const spread = (music, line) => {
    const bars = []; let n = 0, any = false;
    for (const t of music.matchAll(TOK)) {
      if (t[1]) { if (any) bars.push(n); n = 0; any = false; continue; }
      if (t[0].trim()) any = true;
      if (/^(\[[^\]:]*\]|[\^_=]*[A-Ga-g])/.test(t[0])) n++;
    }
    if (any) bars.push(n);
    const q = line.match(/[^\s\-_*|]+-?|[-_*|]/g) || [], out = []; let i = 0;
    for (const b of bars) { let k = 0; while (k < b && i < q.length && q[i] !== '|') { out.push(q[i++]); k++; } while (k++ < b) out.push('*'); if (q[i] === '|') i++; }
    return out;
  };
  const pickVerses = (abc, keep) => {
    const L = (abc || '').split('\n'), sys = systems(L), max = verses(abc), on = (keep || []).map(v => v - 1).filter(v => v >= 0 && v < max).sort((a, b) => a - b);
    if (max < 2 || !on.length || on.length === max) return abc;
    for (const s of sys) s.t = s.w.map(i => spread(L[s.i], L[i].slice(2)));
    // 후렴처럼 첫 줄에만 적힌 가사는 모든 절이 함께 부른다
    const solo = (s, j) => s.t.length > 0 && s.t[0][j] !== '*' && s.t.slice(1).every(t => t[j] === '*'), named = new Set(), gone = new Set();
    sys.forEach((s, k) => {
      const have = on.filter(v => v < s.w.length); if (s.w.length < 2 || !have.length) return;
      if (have[0] > 0) for (let j = 0, len = s.t[0].length; j < len; j++) {
        if (!solo(s, j)) continue;
        let e = j; while (e < len && solo(s, e)) e++;
        if (e - j > 2 || (e === len && sys[k + 1] && solo(sys[k + 1], 0))) for (let x = j; x < e; x++) s.t[have[0]][x] = s.t[0][x];
        j = e;
      }
      s.w.forEach((i, v) => {
        if (!have.includes(v)) { gone.add(i); return; }
        const t = s.t[v], f = t.findIndex(x => !/^[*_-]$/.test(x));
        if (f >= 0 && !named.has(v)) { named.add(v); if (!/^\d/.test(t[f])) t[f] = (v + 1) + '.~' + t[f]; }
        L[i] = 'w: ' + t.join(' ');
      });
    });
    return L.filter((_, i) => !gone.has(i)).join('\n');
  };
  // 코드+가사는 "# V2"나 "# 2절"로 시작하는 구간이 한 절이다
  const headVerses = l => /^#/.test(l) ? [...l.matchAll(/\bV(?:erse)?\.?\s*(\d)|(\d)\s*절/gi)].map(m => +(m[1] || m[2])) : [];
  const chartVerses = t => [...new Set((t || '').split('\n').flatMap(headVerses))].sort((a, b) => a - b);
  const pickChart = (t, keep) => {
    if (!keep?.length || !chartVerses(t).some(v => keep.includes(v))) return t;
    let on = true; return t.split('\n').filter(l => { if (/^#/.test(l)) { const v = headVerses(l); on = !v.length || v.some(x => keep.includes(x)); } return on; }).join('\n');
  };
  // 고른 줄만 남긴다. 줄 번호를 붙여 두고 절을 고른 다음에 뺀다.
  const pickLines = (t, keep, cut) => {
    const L = (t || '').split('\n'); if (!cut?.keep?.length || L.length !== cut.n) return pickChart(t, keep);
    const on = new Set(cut.keep), out = []; let last = false;
    for (const l of pickChart(L.map((l, i) => l + '\u0001' + i).join('\n'), keep).split('\n')) {
      const [s, i] = l.split('\u0001'); if (s.trim()) last = on.has(+i); if (last) out.push(s);
    }
    return out.some(l => l.trim()) ? out.join('\n') : pickChart(t, keep);
  };
  // 마디를 n줄로 고르게 나눈다. 원본에서 줄이 바뀌던 자리를 먼저 고른다.
  const rows = (T, n) => {
    const B = T.bars, N = B.length, sum = [0]; B.forEach((b, i) => sum.push(sum[i] + b.k + 1.5 + (b.m.match(/"/g) || []).length * .3));
    const avg = sum[N] / n, best = Array.from({ length: n + 1 }, () => Array(N + 1).fill(1e9)), from = best.map(r => r.slice()); best[0][0] = 0;
    for (let r = 1; r <= n; r++) for (let j = r; j <= N; j++) for (let i = r - 1; i < j; i++) {
      const d = (sum[j] - sum[i]) / avg - 1, v = best[r - 1][i] + (d > 0 ? d * d * 3 : d * d * (j === N ? .5 : 1)) - (B[j - 1].brk ? .12 : 0) - (i && B[i].part ? .3 : 0);
      if (v < best[r][j]) { best[r][j] = v; from[r][j] = i; }
    }
    const cuts = []; for (let r = n, j = N; r > 0; r--) { cuts.unshift([from[r][j], j]); j = from[r][j]; }
    const out = [...T.head];
    for (const [i, j] of cuts) {
      out.push(...barLine(B.slice(i, j)));
    }
    return out.join('\n');
  };
  const sizeCache = new Map();
  const least = (abc, t) => { const k = t + '|' + abc; if (!sizeCache.has(k)) { if (sizeCache.size > 3000) sizeCache.clear(); const { out } = engrave(abc, 120, 46, t); sizeCache.set(k, out && { abc, min: out.w * 1.03, h: out.h }); } return sizeCache.get(k); };
  // 칸의 가로와 세로에 맞춰 줄 수와 글자 배율을 함께 고른다. 코드와 가사가 종이에 가장 크게 찍히는 조합을 쓴다.
  // z는 악보 전체의 배율, g는 음표에 견준 글자 배율이라 종이의 글자 크기는 z * g에 비례한다.
  const GROW = [1, 1.12, 1.25, 1.4], THIN = .55; // 오선이 THIN보다 작아지면 음표를 읽기 어려워 점수를 깎는다
  const fitStaff = async (abc, w, bh, size, fill, t = 1) => {
    const src = clean(abc), T = barsOf(abc), first = least(src, t); if (!first) return null;
    const want = fill ? 2 * Math.max(1, size) : 1.15 * size, cap = (fill ? 1.7 : 1.35) * Math.max(fill ? 1 : 0, size) * t;
    const lim = g => Math.min(want, cap / g), zOf = (c, g) => Math.min(w / c.min, bh / c.h, lim(g)), score = (z, g) => z * g * Math.min(1, z / THIN);
    let pick = first, n = T ? T.lines : 1, G = t, top = score(zOf(first, t), t) * 1.02;
    const lines = T ? Array.from({ length: T.bars.length }, (_, i) => i + 1).filter(r => r >= T.lines / 3) : [];
    for (const m of GROW) {
      const g = t * m, try1 = (c, r) => { const v = c ? score(zOf(c, g), g) : 0; if (v > top + .004) { top = v; pick = c; n = r; G = g; } };
      try1(least(src, g), T ? T.lines : 1);
      for (const r of lines) { const c = least(rows(T, r), g); if (!c) continue; try1(c, r); if (score(Math.min(bh / c.h, lim(g)), g) < top) break; }
    }
    let z = zOf(pick, G) * (fill ? Math.min(1, size) : 1), s = await staff(pick.abc, Math.round(w / z), 46, G); if (!s) return null;
    z = Math.min(w / s.w, bh / s.h);
    const add = n > 1 ? Math.min(fill ? 110 : 24, Math.floor((bh / z - s.h) / (n - 1)) - 1) : 0;
    if (add > 3) { const s2 = await staff(pick.abc, Math.round(w / z), 46 + add, G); if (s2 && s2.h * z <= bh + 1) s = s2; }
    z = Math.min(w / s.w, bh / s.h); return { s, z, text: LYRIC * G * z };
  };

  // 박자에 맞지 않는 마디 번호를 찾는다. 첫 마디와 끝 마디(못갖춘마디)는 뺀다.
  const checkBars = abc => {
    const { tune, out } = engrave(abc, 700);
    if (!tune || !out) return { ok: false, bars: [], warn: ['악보를 그릴 수 없습니다.'] };
    const m = tune.getMeterFraction?.() || { num: 4, den: 4 }, want = m.num / m.den, sums = [];
    let sum = 0, mult = 1, any = false;
    for (const l of tune.lines || []) for (const e of l.staff?.[0]?.voices?.[0] || []) {
      if (e.el_type === 'note') {
        if (e.startTriplet) mult = e.tripletMultiplier || 2 / 3;
        sum += (e.duration || 0) * mult; any = true;
        if (e.endTriplet) mult = 1;
      } else if (e.el_type === 'bar' && any) { sums.push(sum); sum = 0; any = false; }
    }
    if (any) sums.push(sum);
    const bars = sums.map((s, i) => [i + 1, s]).slice(1, -1).filter(([, s]) => Math.abs(s - want) > .001).map(([i]) => i);
    return { ok: true, bars, warn: (tune.warnings || []).map(w => String(w).replace(/<[^>]*>/g, '')) };
  };

  const font = (c, s, b) => { c.font = (b ? 700 : 400) + ' ' + s + 'px ' + FONT; };
  const text = (c, s, x, y, size, o = {}) => {
    font(c, size, o.b); c.fillStyle = o.c || INK; c.textAlign = o.a || 'left';
    let t = String(s);
    if (o.max && o.min) while (size > o.min && c.measureText(t).width > o.max) { size -= .5; font(c, size, o.b); }
    if (o.max) while (t.length > 1 && c.measureText(t).width > o.max) t = t.slice(0, t.endsWith('…') ? -2 : -1) + '…';
    c.fillText(t, x, y);
    const w = c.measureText(t).width;
    c.textAlign = 'left';
    return w;
  };

  const segs = line => {
    const out = []; let m, last = 0, chord = '';
    const re = /\[([^\]]+)\]/g;
    while ((m = re.exec(line))) {
      if (m.index > last || chord) out.push({ chord, t: line.slice(last, m.index) });
      chord = m[1]; last = re.lastIndex;
    }
    if (last < line.length || chord) out.push({ chord, t: line.slice(last) });
    return out;
  };
  const CH = 1.08; // 코드는 가사보다 조금 크게
  const chartFit = (c, body, w, h, size = 1) => {
    const lines = body.replace(/\r/g, '').split('\n');
    const measure = s => lines.map(l => {
      if (/^#/.test(l)) return { head: Core.short(l.replace(/^#+\s*/, '')), h: s * 2 };
      if (!l.trim()) return { h: s * .7 };
      const g = segs(l), ch = g.some(x => x.chord), ly = g.some(x => x.t.trim());
      let x = 0;
      for (const q of g) {
        font(c, s); const tw = c.measureText(q.t).width;
        font(c, s * CH, 1); const cw = q.chord ? c.measureText(q.chord).width + s * .35 : 0;
        q.x = x; x += Math.max(tw, cw);
      }
      return { g, ch, ly, w: x, h: (ch ? s * 1.25 : 0) + (ly ? s * 1.35 : s * .3) };
    });
    let best;
    for (let s = Math.round(30 * size * 2) / 2; s >= 7; s -= .5) for (const cols of [1, 2]) {
      const gap = 28, cw = (w - gap * (cols - 1)) / cols, ls = measure(s);
      if (ls.some(l => l.w > cw)) continue;
      const place = []; let col = 0, y = 0;
      for (let i = 0; i < ls.length; i++) {
        const need = ls[i].head !== undefined && ls[i + 1] ? ls[i].h + ls[i + 1].h : ls[i].h;
        if (y + need > h && y > 0) { col++; y = 0; }
        place.push({ ...ls[i], px: col * (cw + gap), py: y }); y += ls[i].h;
      }
      best = { s, place };
      if (col < cols) return best;
    }
    return best ? { ...best, over: true } : { s: 7, over: true, place: [] };
  };
  const drawChart = (c, body, x, y, w, h, size) => {
    const f = chartFit(c, body, w, h, size), s = f.s;
    for (const l of f.place) {
      const lx = x + l.px, ly = y + l.py;
      if (ly + l.h > y + h + 2) continue;
      if (l.head !== undefined) {
        font(c, s * 1.15, 1); const tw = c.measureText(l.head).width;
        c.fillStyle = tint(l.head); c.fillRect(lx, ly + s * .35, tw + s * .8, s * 1.5);
        text(c, l.head, lx + s * .4, ly + s * 1.5, s * 1.15, { b: 1 });
      } else if (l.g) {
        const cy = ly + s, ty = ly + (l.ch ? s * 1.25 : 0) + s;
        for (const q of l.g) {
          if (q.chord) text(c, q.chord, lx + q.x, cy, s * CH, { b: 1, c: WINE });
          text(c, q.t, lx + q.x, ty, s);
        }
      }
    }
    return !f.over;
  };

  // 조금 넘치는 송폼은 글자를 줄여 한 줄에 넣는다 (75%까지)
  const formScale = (c, tokens, w, k) => { font(c, 20 * k, 1); const all = tokens.reduce((t, f) => t + c.measureText(f).width + 16 * k, -4 * k); return all > w && all * .75 <= w ? w / all * .995 : 1; };
  const formRow = (c, tokens, x, y, w, k) => {
    k *= formScale(c, tokens, w, k);
    let cx = x, cy = y; const h = 30 * k;
    for (const t of tokens) {
      font(c, 20 * k, 1); const tw = c.measureText(t).width + 12 * k;
      if (cx + tw > x + w) { cx = x; cy += h + 5 * k; }
      c.fillStyle = tint(t); c.fillRect(cx, cy, tw, h);
      text(c, t, cx + 6 * k, cy + 22 * k, 20 * k, { b: 1 });
      cx += tw + 4 * k;
    }
    return tokens.length ? cy + h - y : 0;
  };

  // 원본 사진의 크기. 여러 쪽은 같은 높이로 나란히 놓는다. st는 가로로 늘인 정도, z는 칸 안에서의 크기.
  const IG = 10, shape = im => ({ A: im.reduce((t, g) => t + g.width / g.height, 0), ig: IG * Math.max(0, im.length - 1) });
  const imgFit = (u, w, bh) => { const h = Math.min(bh, Math.max(10, w - u.ig) / (u.A * u.st)) * u.iz; return { w: u.A * u.st * h + u.ig, h }; };

  // 원본 사진 위의 구간 표시. x, y는 표시의 가운데이고 사진 안의 0~1이다.
  const drawTag = (c, t, x, y, k) => {
    font(c, 32 * k, 1); const w = c.measureText(t).width + 18 * k, h = 41 * k;
    c.fillStyle = tint(t); c.fillRect(x - w / 2, y - h / 2, w, h); c.strokeStyle = INK; c.lineWidth = 1; c.strokeRect(x - w / 2, y - h / 2, w, h);
    text(c, t, x, y + 11.5 * k, 32 * k, { b: 1, a: 'center' });
  };

  const drawSong = async (c, it, n, x, y, w, h) => {
    const T = it.t || 1, k = Math.max(1, Math.min(1.4, w / 520)) * Math.max(.7, Math.min(1, h / 360)) * (1 + (T - 1) * .4), warn = [];
    c.fillStyle = WINE; c.fillRect(x, y, 34 * k, 34 * k);
    text(c, n, x + 17 * k, y + 24 * k, 19 * k, { b: 1, c: '#fff', a: 'center' });
    font(c, 24 * k, 1); const kw = c.measureText(it.key).width + 24 * k;
    c.fillStyle = MARK; c.fillRect(x + w - kw, y, kw, 34 * k);
    text(c, it.key, x + w - kw / 2, y + 26 * k, 24 * k, { b: 1, a: 'center' });
    const orig = it.key !== it.song.key ? '원키 ' + it.song.key : '';
    if (orig) text(c, orig, x + w - kw - 8 * k, y + 24 * k, 15 * k, { a: 'right', c: SOFT });
    const room = w - 44 * k - kw - (orig ? 82 * k : 14), tw = text(c, it.song.title || '제목 없음', x + 44 * k, y + 26 * k, 27 * k, { b: 1, min: 17 * k, max: room });
    let cy = y + 42 * k;
    // 빠르기는 제목이나 송폼 옆의 빈자리에 적고, 자리가 없을 때만 한 줄을 쓴다
    let side = '', beat = [it.song.bpm && '♩=' + it.song.bpm, it.song.meter].filter(Boolean).join('  ');
    font(c, 15 * k); const bw = c.measureText(beat).width;
    const used = tw;
    font(c, 20 * k, 1); const fw = it.form.reduce((t, f) => t + c.measureText(f).width + 16 * k, 0);
    if (beat && it.form.length && fw + bw + 6 * k <= w) { side = beat; beat = ''; }
    else if (beat && used + bw + 14 * k <= room) { text(c, beat, x + 44 * k + used + 12 * k, y + 25 * k, 15 * k, { c: SOFT }); beat = ''; }
    const meta = beat, memo = (it.note || '').split('\n')[0];
    // 송폼이 없으면 곡 메모 옆에 붙인다
    font(c, 18 * k, 1); const nw = c.measureText(memo).width; font(c, 15 * k);
    if (meta && memo && !it.form.length && nw + c.measureText(meta).width + 14 * k <= w) text(c, meta, x + w, cy + 17 * k, 15 * k, { a: 'right', c: SOFT });
    else if (meta) { text(c, meta, x, cy + 14 * k, 16 * k, { c: SOFT, max: w }); cy += 24 * k; }
    if (side) text(c, side, x + w, cy + 21 * k, 15 * k, { a: 'right', c: SOFT });
    if (it.form.length) cy += formRow(c, it.form, x, cy, w, k) + 6 * k;
    if (it.note) {
      for (const l of it.note.split('\n').slice(0, 3)) { text(c, l, x, cy + 17 * k, 18 * k, { b: 1, c: WINE, min: 13 * k, max: w }); cy += 25 * k; }
    }
    cy += 6 * k;
    const top = cy - y, bh = Math.max(20, y + h - cy); let end = y + h;
    const empty = m => { text(c, m, x + w / 2, cy + Math.min(bh / 2, 120), 15 * k, { c: SOFT, a: 'center', max: w }); };
    if (it.view === 'staff') {
      const f = it.abc ? await fitStaff(it.abc, w, bh, it.size, it.fill, T) : null;
      if (f) {
        const { s, z } = f;
        c.drawImage(s.img, x + (w - s.w * z) / 2, cy, s.w * z, s.h * z); end = cy + s.h * z;
        if (f.text < 12) warn.push('코드와 가사가 작습니다. 손잡이를 끌어 이 곡의 가로나 세로를 늘리거나, 한 장에 넣을 곡 수나 단 수를 줄여 보세요');
      }
      else empty(self.CONTI_WEB ? '음표가 아직 없습니다. 악보 수정에서 AI로 읽어 채우세요.' : '오선보 데이터가 없습니다. 악보 수정에서 사진을 올려 분석하세요.');
    } else if (it.view === 'chart') {
      if (it.chart.trim()) { if (!drawChart(c, it.chart, x, cy, w, bh, it.size * T)) warn.push('가사가 칸을 넘칩니다. 이 곡의 세로나 가로를 늘리세요'); }
      else empty(self.CONTI_WEB ? '코드가 아직 없습니다. 악보 수정에서 AI로 읽거나 직접 입력하세요.' : '코드 악보가 없습니다. 악보를 올리거나 직접 입력하세요.');
    } else {
      const im = it.imgs || [];
      if (im.length) {
        const f = imgFit(it, w, bh); let gx = x + (w - f.w) / 2;
        im.forEach((g, i) => { const gw = g.width / g.height * it.st * f.h; c.drawImage(g, gx, cy, gw, f.h); for (const p of it.tags?.[i] || []) drawTag(c, p.t, gx + p.x * gw, cy + p.y * f.h, k); gx += gw + IG; });
        end = cy + f.h;
        if (it.key !== it.song.key) warn.push('원본 사진은 ' + it.song.key + ' 키 그대로입니다. 바뀐 키는 오선보에서 보입니다');
      } else empty('원본 악보 이미지가 없습니다.');
    }
    return { warn, top, end: Math.min(end, y + h) };
  };

  const pageHead = (c, L, ct, no) => {
    const x = L.m, w = L.w - L.m * 2;
    const r = [ct.date && dateText(ct.date), ct.leader && '인도 ' + ct.leader, no].filter(Boolean).join('   ');
    const rw = r ? text(c, r, x + w, L.m + 23, 18, { a: 'right', c: SOFT }) : 0;
    text(c, ct.title || '찬양 콘티', x, L.m + 24, 29, { b: 1, c: WINE, min: 20, max: w - rw - 20 });
    c.fillStyle = WINE; c.fillRect(x, L.m + 33, w, 2);
  };
  const dateText = s => { const [y, m, d] = s.split('-').map(Number), t = new Date(y, m - 1, d); return y + '년 ' + m + '월 ' + d + '일 (' + '일월화수목금토'[t.getDay()] + ')'; };
  const mk = L => {
    const cv = document.createElement('canvas'); cv.width = L.w * SCALE; cv.height = L.h * SCALE;
    const c = cv.getContext('2d'); c.scale(SCALE, SCALE); c.imageSmoothingQuality = 'high'; c.fillStyle = '#fff'; c.fillRect(0, 0, L.w, L.h);
    return [cv, c];
  };

  const drawCover = (c, L, ct, items, no) => {
    pageHead(c, L, ct, no);
    const x = L.m, w = L.w - L.m * 2; let y = L.m + 56;
    for (const l of (ct.memo || '').split('\n').filter(Boolean).slice(0, 6)) { text(c, l, x, y + 17, 20, { max: w }); y += 29; }
    if (ct.memo) y += 10;
    const rh = Math.min(104, (L.h - y - 70) / Math.max(1, items.length));
    const z = Math.min(1, rh / 84);
    items.forEach((it, i) => {
      text(c, i + 1, x, y + 32 * z, 32 * z, { b: 1, c: WINE });
      text(c, it.song.title || '제목 없음', x + 48, y + 30 * z, 28 * z, { b: 1, min: 18 * z, max: w - 220 });
      text(c, [it.form.join(' – '), it.note.split('\n')[0]].filter(Boolean).join('   '), x + 48, y + 60 * z, 20 * z, { c: SOFT, min: 14 * z, max: w - 130 });
      text(c, it.song.bpm ? '♩=' + it.song.bpm : '', x + w - 82, y + 29 * z, 18 * z, { c: SOFT, a: 'right' });
      c.fillStyle = MARK; c.fillRect(x + w - 70, y + 2, 70, 38 * z);
      text(c, it.key, x + w - 35, y + 31 * z, 27 * z, { b: 1, a: 'center' });
      c.fillStyle = LINE; c.fillRect(x, y + rh - 12, w, 1);
      y += rh;
    });
  };

  // 각 곡이 들어갈 칸. 단의 가로 비율(widths)과 곡의 세로 비율(tall)을 쓴다.
  const share = col => {
    const set = col.reduce((t, u) => t + (u.tall || 0), 0), auto = col.filter(u => !u.tall), aw = auto.reduce((t, u) => t + u.room, 0);
    const rest = Math.max(1 - set, auto.length * .15), raw = col.map(u => u.tall || rest * u.room / aw), sum = raw.reduce((a, b) => a + b, 0);
    return raw.map(v => sum > 1 ? v / sum : v);
  };
  // each: 쪽마다 따로 정한 곡 수(0이면 per를 따른다). wide: 단 수가 다른 쪽에서 따로 정한 단의 가로
  const capOf = (P, i) => P.each?.[i] || P.per, sheetOf = (P, i) => ({ ...P, per: capOf(P, i), widths: P.wide?.[i]?.length === colsOf({ ...P, per: capOf(P, i) }) ? P.wide[i] : P.widths });
  const widthsOf = P => { const n = colsOf(P), w = P.widths?.length === n ? P.widths : Array(n).fill(1), t = w.reduce((a, b) => a + b, 0); return w.map(v => v / t); };
  // 곡을 장마다 나눈다. join이 켜진 곡은 장이 차 있어도 앞 장에 함께 들어간다.
  const split = (units, P) => { const out = []; for (const u of units) { const last = out[out.length - 1]; if (!last || (last.length >= capOf(P, out.length - 1) && !u.join)) out.push([u]); else last.push(u); } return out; };
  // 단을 고른 곡(col)은 그 단에, 나머지는 빈 단부터 차례로 채운다.
  const columns = (part, per, cols) => {
    const own = u => u.col >= 1 && u.col <= cols, set = Array(cols).fill(0), auto = Array(cols).fill(0);
    for (const u of part) if (own(u)) set[u.col - 1]++;
    let left = Math.max(per, part.length) - set.reduce((a, b) => a + b, 0);
    for (let q = 0; q < cols && left > 0; q++) if (!set[q]) { auto[q]++; left--; }
    for (; left > 0; left--) { let k = 0; for (let q = 1; q < cols; q++) if (auto[q] < auto[k] || (auto[q] === auto[k] && set[q] < set[k])) k = q; auto[k]++; }
    const out = Array.from({ length: cols }, () => []); let q = 0;
    for (const u of part) { if (own(u)) { out[u.col - 1].push(u); continue; } while (!auto[q]) q++; auto[q]--; out[q].push(u); }
    return out;
  };
  const place = (ct, units) => {
    const P = page(ct), [a, b] = SIZE[P.paper] || SIZE.A3;
    const L = { w: Math.round((P.land ? b : a) * MM), h: Math.round((P.land ? a : b) * MM), m: P.margin * MM, paper: P.paper, land: P.land };
    const g = P.gap * MM, top = L.m + 42, H = L.h - top - L.m, sheets = [], side = [], lay = i => { const Q = sheetOf(P, i), cols = colsOf(Q); return { per: Q.per, cols, ws: widthsOf(Q), all: L.w - L.m * 2 - g * (cols - 1) }; };
    for (const [i, part] of split(units, P).entries()) {
      const { per, cols, ws, all } = side[i] = lay(i), boxes = [], C = columns(part, per, cols); let x = L.m;
      for (let q = 0; q < cols; q++) {
        const col = C[q], free = H - g * (col.length - 1), sh = share(col); let y = top;
        col.forEach((u, r) => { boxes.push({ u, q, r, share: sh[r], free, x, y, w: all * ws[q], h: free * sh[r] }); y += free * sh[r] + g; });
        x += all * ws[q] + g;
      }
      sheets.push(boxes);
    }
    if (!side.length) side.push(lay(0));
    return { L, P, g, top, H, side, sheets };
  };

  const render = async (ct, items) => {
    await Promise.all([document.fonts.load('400 16px "IBM Plex Sans KR"', '가'), document.fonts.load('700 16px "IBM Plex Sans KR"', '가')]).catch(() => {});
    const P0 = page(ct), per = P0.each?.some(Boolean) ? 0 : P0.per, pages = [];
    const units = [];
    items.forEach((it, i) => {
      if (per === 1 && it.view === 'image' && it.imgs?.length > 1) it.imgs.forEach((g, j) => units.push({ ...it, n: i + 1, imgs: [g], tags: [it.tags?.[j]], join: it.join && !j }));
      else units.push({ ...it, n: i + 1 });
    });
    for (const u of units) if (u.view === 'image' && u.imgs?.length) Object.assign(u, shape(u.imgs));
    const { L, sheets } = place(ct, units);
    const cover = !!(ct.cover && items.length), total = sheets.length + cover, no = () => total > 1 ? (pages.length + 1) + ' / ' + total : '';
    if (cover) { const [cv, c] = mk(L); drawCover(c, L, ct, items, no()); pages.push({ cv, label: '순서표', warn: [] }); }
    for (const boxes of sheets) {
      const [cv, c] = mk(L), part = boxes.map(b => b.u), warn = [];
      pageHead(c, L, ct, no());
      for (const b of boxes) {
        const r = await drawSong(c, b.u, b.u.n, b.x, b.y, b.w, b.h);
        b.u.end = (r.end - b.y) / b.h; b.u.top = r.top; for (const m of r.warn) warn.push(b.u.song.title + ': ' + m);
      }
      pages.push({ cv, label: part.map(u => u.n + '. ' + u.song.title + ' (' + u.key + ')').join(', '), warn, sheet: sheets.indexOf(boxes) });
    }
    return { pages, L, units };
  };
  return { MM, tint, page, colsOf, capOf, sheetOf, widthsOf, split, columns, place, imgFit, barsOf, rows, verses, pickVerses, chartVerses, pickLines, pickBars, strips, partsOf, setParts, guessParts, render, checkBars, engrave, loadImg, dateText };
})();
