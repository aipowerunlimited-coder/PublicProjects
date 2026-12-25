'use strict';
/* ===== Charts: one SVG renderer for all apps, plus DrawingML chart export/import ===== */
const CHART_TYPES = [['column', 'Column'], ['stacked', 'Stacked column'], ['bar', 'Bar'], ['line', 'Line'], ['area', 'Area'], ['pie', 'Pie'], ['doughnut', 'Doughnut'], ['scatter', 'Scatter']];
const CHART_COL = ['#4472c4', '#ed7d31', '#70ad47', '#ffc000', '#5b9bd5', '#a64d79', '#7f7f7f', '#264478'];
function niceScale(lo, hi) {
  if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; } if (lo > 0) lo = 0; if (hi < 0) hi = 0; if (lo === hi) hi = lo + 1;
  const raw = (hi - lo) / 5, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].find(x => x * p >= raw * (1 - 1e-12)) * p; return { lo: Math.floor(lo / s + 1e-9) * s, hi: Math.ceil(hi / s - 1e-9) * s, s };
}
const tickTxt = v => { const a = Math.abs(v); return a >= 1e9 ? +(v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? +(v / 1e6).toFixed(2) + 'M' : a >= 1e4 ? +(v / 1e3).toFixed(1) + 'k' : String(+v.toFixed(4)); };
function renderChart(sp, W, H) {
  const pal = sp.colors || CHART_COL, col = i => pal[i % pal.length], tx = sp.text || '#444', grid = '#88888855', fs = clamp(Math.min(W, H) / 26, 10, 22);
  const S = sp.series.map(s => ({ ...s, vals: s.vals.map(v => typeof v === 'number' && isFinite(v) ? v : null) })), cats = sp.cats || [];
  const T = (x, y, t, a = 'middle') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" fill="${tx}" font-size="${fs.toFixed(1)}">${esc(t)}</text>`;
  const cut = (t, n) => { t = String(t ?? ''); return t.length > n ? t.slice(0, Math.max(1, n - 1)) + '…' : t; };
  let o = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" font-family="Segoe UI,Calibri,sans-serif" role="img" aria-label="${esc(sp.title || 'Chart')}">`;
  if (sp.bg) o += `<rect width="${W}" height="${H}" fill="${sp.bg}"/>`;
  let top = fs * .8, bot = H - fs * .6;
  if (sp.title) { o += `<text x="${W / 2}" y="${fs * 1.9}" text-anchor="middle" fill="${tx}" font-size="${fs * 1.35}" font-weight="600">${esc(sp.title)}</text>`; top = fs * 2.9; }
  const round = /pie|doughnut/.test(sp.type), leg = round ? cats.map((c, i) => [c || 'Item ' + (i + 1), col(i)]) : S.map((s, i) => [s.name || 'Series ' + (i + 1), col(i)]);
  if (sp.legend !== false && leg.length && (round || S.length > 1)) {
    const rows = [[]]; let w = 0;
    for (const l of leg.slice(0, 24)) { const t = cut(l[0], 24), lw = t.length * fs * .56 + fs * 2.2; if (w + lw > W - 20 && rows.at(-1).length) { rows.push([]); w = 0; } rows.at(-1).push([t, l[1], lw]); w += lw; }
    const use = rows.slice(0, 3); bot -= use.length * fs * 1.5;
    use.forEach((r, i) => { let x = (W - r.reduce((a, b) => a + b[2], 0)) / 2; const y = bot + fs * (1.4 + i * 1.5); for (const [t, c, lw] of r) { o += `<rect x="${x}" y="${y - fs * .75}" width="${fs * .8}" height="${fs * .8}" rx="2" fill="${c}"/>` + T(x + fs * 1.1, y, t, 'start'); x += lw; } });
  }
  if (!S.length || !S.some(s => s.vals.some(v => v != null))) return o + T(W / 2, H / 2, 'No numbers to chart') + '</svg>';
  if (round) {
    const v = S[0].vals.map(x => Math.max(0, x || 0)), sum = v.reduce((a, b) => a + b, 0) || 1, cx = W / 2, cy = (top + bot) / 2, R = Math.max(5, Math.min(W / 2 - 10, (bot - top) / 2 - 4)), r0 = sp.type === 'doughnut' ? R * .56 : 0; let a = -Math.PI / 2;
    v.forEach((x, i) => {
      const f = x / sum; if (!f) return; const b = a + f * Math.PI * 2, e = f > .9999 ? b - .0001 : b, big = f > .5 ? 1 : 0, P = (r, t) => `${(cx + r * Math.cos(t)).toFixed(2)} ${(cy + r * Math.sin(t)).toFixed(2)}`;
      o += `<path d="${r0 ? `M${P(r0, a)}L${P(R, a)}A${R} ${R} 0 ${big} 1 ${P(R, e)}L${P(r0, e)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a)}` : `M${cx} ${cy}L${P(R, a)}A${R} ${R} 0 ${big} 1 ${P(R, e)}`}Z" fill="${col(i)}" stroke="${sp.bg || '#fff'}" stroke-width="1.5"><title>${esc(cats[i])}: ${x}</title></path>`;
      if (f > .045) { const m = (a + b) / 2, rr = r0 ? (R + r0) / 2 : R * .66, c = rgb(col(i)); o += `<text x="${cx + rr * Math.cos(m)}" y="${cy + rr * Math.sin(m) + fs * .35}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="${c[0] * .3 + c[1] * .59 + c[2] * .11 > 160 ? '#222' : '#fff'}">${Math.round(f * 100)}%</text>`; }
      a = b;
    });
    return o + '</svg>';
  }
  const n = Math.max(cats.length, ...S.map(s => s.vals.length)), st = sp.type === 'stacked';
  const all = st ? Array.from({ length: n }, (_, i) => [S.reduce((a, s) => a + Math.max(0, s.vals[i] || 0), 0), S.reduce((a, s) => a + Math.min(0, s.vals[i] || 0), 0)]).flat() : S.flatMap(s => s.vals).filter(v => v != null);
  const sc = niceScale(Math.min(...all), Math.max(...all)), ticks = []; for (let v = sc.lo; v <= sc.hi + sc.s / 2; v += sc.s) ticks.push(+v.toFixed(10));
  if (sp.type === 'bar') {
    const L = Math.min(W * .35, Math.max(...cats.map(c => String(c ?? '').length), 1) * fs * .56 + fs), R = W - fs * 1.5, B = bot - fs * 1.5, x = v => L + (v - sc.lo) / (sc.hi - sc.lo) * (R - L), bh = (B - top) / n;
    for (const t of ticks) o += `<path d="M${x(t)} ${top}V${B}" stroke="${t === 0 ? tx : grid}"/>` + T(x(t), B + fs * 1.2, tickTxt(t));
    for (let i = 0; i < n; i++) {
      o += T(L - fs * .4, top + bh * (i + .5) + fs * .35, cut(cats[i], Math.floor(L / fs / .56)), 'end');
      S.forEach((s, k) => { const v = s.vals[i]; if (v == null) return; const w = bh * .72 / S.length; o += `<rect x="${Math.min(x(0), x(v))}" y="${top + bh * (i + .14) + k * w}" width="${Math.max(.5, Math.abs(x(v) - x(0)))}" height="${w * .92}" fill="${col(k)}"><title>${esc(s.name)} ${esc(cats[i])}: ${v}</title></rect>`; });
    }
    return o + '</svg>';
  }
  const L = Math.max(...ticks.map(t => tickTxt(t).length)) * fs * .58 + fs * .8 + 4, R = W - fs, B = bot - fs * 1.6, y = v => B - (v - sc.lo) / (sc.hi - sc.lo) * (B - top);
  for (const t of ticks) o += `<path d="M${L} ${y(t)}H${R}" stroke="${t === 0 ? tx : grid}" stroke-width="${t === 0 ? 1 : .8}"/>` + T(L - fs * .4, y(t) + fs * .35, tickTxt(t), 'end');
  if (sp.type === 'scatter') {
    const xs = cats.map((c, i) => typeof c === 'number' ? c : c !== '' && !isNaN(c) ? +c : i + 1), xc = niceScale(Math.min(...xs), Math.max(...xs)), x = v => L + (v - xc.lo) / (xc.hi - xc.lo) * (R - L);
    for (let t = xc.lo; t <= xc.hi + xc.s / 2; t += xc.s) o += T(x(t), B + fs * 1.3, tickTxt(+t.toFixed(10)));
    S.forEach((s, k) => s.vals.forEach((v, i) => { if (v != null && i < xs.length) o += `<circle cx="${x(xs[i])}" cy="${y(v)}" r="${fs * .35}" fill="${col(k)}" fill-opacity=".85"><title>${xs[i]}, ${v}</title></circle>`; }));
    return o + '</svg>';
  }
  const bw = (R - L) / n, longest = Math.min(12, Math.max(...cats.map(c => String(c ?? '').length), 2)), every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((R - L) / (longest * fs * .62)))));
  for (let i = 0; i < n; i += every) o += T(L + bw * (i + .5), B + fs * 1.3, cut(cats[i], Math.max(3, Math.floor(bw * every / fs / .56))));
  if (sp.type === 'column' || st) for (let i = 0; i < n; i++) {
    let up = 0, dn = 0;
    S.forEach((s, k) => {
      const v = s.vals[i]; if (v == null) return; const w = st ? bw * .6 : bw * .72 / S.length, x = L + bw * (i + (st ? .2 : .14)) + (st ? 0 : k * w), base = st ? (v >= 0 ? up : dn) : 0; if (st) { if (v >= 0) up += v; else dn += v; }
      const a = y(base), b = y(base + v); o += `<rect x="${x}" y="${Math.min(a, b)}" width="${w * .94}" height="${Math.max(.5, Math.abs(a - b))}" fill="${col(k)}"><title>${esc(s.name)} ${esc(cats[i])}: ${v}</title></rect>`;
    });
  } else S.forEach((s, k) => {
    const p = s.vals.map((v, i) => v == null ? null : [L + bw * (i + .5), y(v)]); let d = '', pen = 0; p.forEach(q => { if (!q) { pen = 0; return; } d += (pen ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); pen = 1; });
    const ok = p.filter(Boolean); if (!ok.length) return;
    if (sp.type === 'area') o += `<path d="M${ok[0][0]} ${y(0)}L${ok.map(q => q.join(' ')).join('L')}L${ok.at(-1)[0]} ${y(0)}Z" fill="${col(k)}" fill-opacity=".45"/>`;
    o += `<path d="${d}" fill="none" stroke="${col(k)}" stroke-width="${Math.max(2, fs / 6)}" stroke-linejoin="round"/>`; if (sp.type === 'line' && n < 40) ok.forEach(q => o += `<circle cx="${q[0]}" cy="${q[1]}" r="${fs * .25}" fill="${col(k)}"/>`);
  });
  return o + '</svg>';
}
/* grid (first row = series names, first column = labels) <-> chart spec */
function specFromGrid(g) {
  const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v ?? '').replace(/[$,%\s]/g, '')); return isNaN(n) ? null : n; };
  return { cats: g.slice(1).map(r => r[0] ?? ''), series: (g[0] || []).slice(1).map((n, i) => ({ name: String(n ?? ''), vals: g.slice(1).map(r => num(r[i + 1])) })) };
}
const gridFromSpec = s => [['', ...s.series.map(x => x.name)], ...s.cats.map((c, i) => [c, ...s.series.map(x => x.vals[i] ?? '')])];
async function chartDlg(sp) {
  sp ||= { type: 'column', title: 'Chart title', cats: ['Q1', 'Q2', 'Q3', 'Q4'], series: [{ name: 'North', vals: [43, 52, 61, 70] }, { name: 'South', vals: [24, 44, 38, 56] }] };
  const type = h('select', { value: sp.type }, CHART_TYPES.map(t => h('option', { value: t[0] }, t[1]))), title = h('input', { value: sp.title || '' }), leg = h('input', { type: 'checkbox' }); leg.checked = sp.legend !== false;
  const pv = h('div', { class: 'cprev' });
  const area = h('textarea', { rows: 8, spellcheck: 'false', value: gridFromSpec(sp).map(r => r.join('\t')).join('\n'), style: 'font-family:Consolas;tab-size:10;white-space:pre', onkeydown: e => { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); area.setRangeText('\t', area.selectionStart, area.selectionEnd, 'end'); upd(); } } });
  const get = () => { const t = area.value.replace(/\s+$/, ''), sep = t.includes('\t') ? '\t' : ','; return { ...sp, type: type.value, title: title.value, legend: leg.checked, ...specFromGrid(t.split('\n').map(r => r.split(sep).map(x => x.trim()))) }; };
  const upd = () => pv.innerHTML = renderChart({ ...get(), text: '#444', bg: '#fff' }, 420, 250);
  for (const e of [type, title, area, leg]) e.addEventListener('input', upd); upd();
  return dialog({
    title: 'Chart', width: 860, onok: get, ok: 'Use chart', body: h('div', { class: 'cdlg' }, h('div', { class: 'form' }, h('label', {}, h('span', {}, 'Type'), type), h('label', {}, h('span', {}, 'Title'), title),
      h('label', {}, h('span', {}, 'Data. First row: series names. First column: labels. You can paste cells from a spreadsheet, or use commas.'), area), h('label', { class: 'ck' }, leg, 'Show legend')), pv)
  });
}
async function chartPng(sp, W = 600, H = 340) {
  const svg = renderChart({ ...sp, bg: '#ffffff' }, W, H).replace('width="100%" height="100%"', `width="${W * 2}" height="${H * 2}"`), i = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), c = h('canvas');
  c.width = W * 2; c.height = H * 2; c.getContext('2d').drawImage(i, 0, 0, W * 2, H * 2); return c.toDataURL('image/png');
}

/* ----- DrawingML ----- */
function chartXml(sp, refs, ext) {
  const round = /pie|doughnut/.test(sp.type), cols = (sp.colors || CHART_COL).map(c => c.slice(1)), fill = c => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`, sc = sp.type === 'scatter', sz = sp.sz || 1000;
  const tc = (sp.text && hex(sp.text) || '#595959').slice(1), txPr = `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}">${fill(tc)}</a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>`;
  const strC = (f, v) => `<c:strRef><c:f>${esc(f)}</c:f><c:strCache><c:ptCount val="${v.length}"/>${v.map((x, i) => `<c:pt idx="${i}"><c:v>${esc(x)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>`;
  const numC = (f, v) => `<c:numRef><c:f>${esc(f)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${v.length}"/>${v.map((x, i) => typeof x === 'number' ? `<c:pt idx="${i}"><c:v>${x}</c:v></c:pt>` : '').join('')}</c:numCache></c:numRef>`;
  const n = sp.cats.length, ser = (round ? sp.series.slice(0, 1) : sp.series).map((s, i) => {
    const c = cols[i % cols.length], ln = `<a:ln w="28575" cap="rnd">${fill(c)}<a:round/></a:ln>`;
    return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${strC(refs.ser[i].name, [s.name || 'Series ' + (i + 1)])}</c:tx>`
      + (round ? '' : `<c:spPr>${sc ? '<a:ln w="19050"><a:noFill/></a:ln>' : sp.type === 'line' ? ln : fill(c)}</c:spPr>`)
      + (/column|stacked|^bar/.test(sp.type) ? '<c:invertIfNegative val="0"/>' : '')
      + (sc || sp.type === 'line' ? `<c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr>${fill(c)}</c:spPr></c:marker>` : '')
      + (round ? Array.from({ length: n }, (_, k) => `<c:dPt><c:idx val="${k}"/><c:bubble3D val="0"/><c:spPr>${fill(cols[k % cols.length])}</c:spPr></c:dPt>`).join('') + '<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/></c:dLbls>' : '')
      + (sc ? `<c:xVal>${numC(refs.cat, sp.cats.map((x, k) => x !== '' && x != null && !isNaN(x) ? +x : k + 1))}</c:xVal><c:yVal>${numC(refs.ser[i].val, s.vals)}</c:yVal><c:smooth val="0"/>` : `<c:cat>${strC(refs.cat, sp.cats)}</c:cat><c:val>${numC(refs.ser[i].val, s.vals)}</c:val>` + (sp.type === 'line' ? '<c:smooth val="0"/>' : '')) + '</c:ser>';
  }).join(''), ax = '<c:axId val="111111"/><c:axId val="222222"/>', bars = (dir, grp, x = '') => `<c:barChart><c:barDir val="${dir}"/><c:grouping val="${grp}"/><c:varyColors val="0"/>${ser}<c:gapWidth val="80"/>${x}${ax}</c:barChart>`;
  const body = {
    column: () => bars('col', 'clustered'), stacked: () => bars('col', 'stacked', '<c:overlap val="100"/>'), bar: () => bars('bar', 'clustered'),
    line: () => `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/>${ax}</c:lineChart>`, area: () => `<c:areaChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}${ax}</c:areaChart>`,
    pie: () => `<c:pieChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/></c:pieChart>`, doughnut: () => `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="56"/></c:doughnutChart>`,
    scatter: () => `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${ser}${ax}</c:scatterChart>`
  }[sp.type]();
  const bar = sp.type === 'bar', ln = (w, c) => `<c:spPr><a:ln w="${w}">${fill(c)}</a:ln></c:spPr>`, gl = `<c:majorGridlines>${ln(6350, 'D9D9D9')}</c:majorGridlines>`;
  const common = (id, pos, g, rev) => `<c:axId val="${id}"/><c:scaling><c:orientation val="${rev ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/>${g ? gl : ''}<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${ln(9525, 'BFBFBF')}${txPr}`;
  const axes = round ? '' : (sc ? `<c:valAx>${common(111111, 'b', 0)}<c:crossAx val="222222"/><c:crosses val="autoZero"/></c:valAx>` : `<c:catAx>${common(111111, bar ? 'l' : 'b', 0, bar)}<c:crossAx val="222222"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`) + `<c:valAx>${common(222222, bar ? 'b' : 'l', 1)}<c:crossAx val="111111"/><c:crosses val="${bar ? 'max' : 'autoZero'}"/></c:valAx>`;
  const title = sp.title ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="${Math.round(sz * 1.4)}" b="1">${fill(tc)}</a:rPr><a:t>${esc(sp.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>` : '';
  return XML + `<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${OR}"><c:roundedCorners val="0"/><c:chart>${title}<c:autoTitleDeleted val="${sp.title ? 0 : 1}"/><c:plotArea><c:layout/>${body}${axes}</c:plotArea>${sp.legend !== false && (round || sp.series.length > 1) ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${txPr}</c:legend>` : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>${ext ? `<c:externalData r:id="${ext}"><c:autoUpdate val="0"/></c:externalData>` : ''}</c:chartSpace>`;
}
function parseChart(x) {
  const pa = X.all(x, 'plotArea')[0], groups = pa ? [...pa.children].filter(c => /Chart$/.test(c.localName)) : []; if (!groups.length) return null;
  const g = groups[0], t = g.localName, stacked = /[sS]tacked/.test(X.a(X.kid(g, 'grouping'), 'val'));
  const type = t.startsWith('bar') ? (X.a(X.kid(g, 'barDir'), 'val') === 'bar' ? 'bar' : stacked ? 'stacked' : 'column') : ['line', 'area', 'pie', 'doughnut', 'scatter'].find(k => t.startsWith(k)) || (t.startsWith('ofPie') ? 'pie' : t.startsWith('bubble') ? 'scatter' : 'column');
  const pts = (e, num) => { if (!e) return []; const c = X.all(e, 'ptCount')[0], o = Array(Math.min(10000, +X.a(c, 'val') || 0)).fill(num ? null : ''); for (const p of X.all(e, 'pt')) { const v = X.kid(p, 'v')?.textContent ?? ''; o[+p.getAttribute('idx')] = num ? +v : v; } return o; };
  const f = e => e ? X.all(e, 'f')[0]?.textContent : null; let cats = [], catRef = null;
  const series = groups.flatMap(c => X.kids(c, 'ser')).map((s, i) => {
    const c = X.kid(s, 'cat') || X.kid(s, 'xVal'), v = X.kid(s, 'val') || X.kid(s, 'yVal'), tx = X.kid(s, 'tx'); if (!cats.length) { cats = pts(c, type === 'scatter'); catRef = f(c); }
    return { name: X.all(tx, 'v')[0]?.textContent || 'Series ' + (i + 1), vals: pts(v, 1), ref: f(v), nref: f(tx) };
  });
  if (!cats.length) cats = (series[0]?.vals || []).map((_, i) => i + 1);
  const ti = X.kid(x, 'chart', 'title'); return { type, title: ti ? X.all(ti, 't').map(q => q.textContent).join('') : '', cats, series, catRef, legend: !!X.kid(x, 'chart', 'legend') };
}
