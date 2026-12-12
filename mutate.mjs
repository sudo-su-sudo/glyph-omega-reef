import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const BASE_OPS = ['⊕', '⊞', '⊘', '↻', '×', '⧖', '∿', '⊖'];
const sha = process.env.GITHUB_SHA || '0000000000000000000000000000000000000000';
const allowedObservers = new Set(['GENESIS', 'MANUAL', 'HUMAN', 'SEARCH_BOT', 'AI_BOT', 'AMBIENT_BOT']);
const requestedObserver = process.env.OBSERVER_CLASS || 'GENESIS';
const observer = allowedObservers.has(requestedObserver) ? requestedObserver : 'UNKNOWN';
const path = (process.env.OBSERVER_PATH || '/tx/000000').slice(0, 512);
const nowIso = new Date().toISOString();

let seed = createHash('sha256').update(`${sha}:${observer}:${path}`).digest().readUInt32BE(0);
const rng = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const imul = (a, b) => Math.imul(a, b);
const randInt = (n) => Math.floor(rng() * n);

let dna = {
  gen: 0,
  lastPulse: nowIso,
  orgA: { freq: 3, phase: 7, mask: 42, scale: 5, history: [] },
  orgB: { tape: [['⧖', 3], ['⊞', 7], ['⊕', 42]], macros: {} },
  score: 0.5,
  regime: 'GENESIS',
  lineage: []
};

if (existsSync('index.html')) {
  const raw = readFileSync('index.html', 'utf8');
  const match = raw.match(/<script id="organism-dna" type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('index.html exists but has no organism DNA; refusing to replace existing history');
  let parsed;
  try {
    parsed = JSON.parse(match[1]);
  } catch (error) {
    throw new Error('Could not parse organism DNA; refusing to replace existing history', { cause: error });
  }
  const savedDna = parsed.organismDna;
  if (
    !savedDna ||
    !Number.isSafeInteger(savedDna.gen) ||
    savedDna.gen < 0 ||
    !savedDna.orgA ||
    !Array.isArray(savedDna.orgA.history) ||
    !savedDna.orgB ||
    !Array.isArray(savedDna.orgB.tape) ||
    !savedDna.orgB.macros ||
    !Array.isArray(savedDna.lineage)
  ) {
    throw new Error('Organism DNA is incomplete or invalid; refusing to replace existing history');
  }
  dna = savedDna;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

const genTarget = (a) => Array.from({ length: 16 }, (_, i) => {
  const v = ((i * a.freq + a.phase) * a.scale) ^ a.mask;
  return ((v & 255) < 128 ? (v & 255) * 2 : (255 - (v & 255)) * 2) & 255;
});

const expandTape = (tape, macros, depth = 0) => {
  if (depth > 3) return [];
  const out = [];
  for (const [op, k] of tape) {
    if (macros[op]) out.push(...expandTape(macros[op], macros, depth + 1));
    else out.push([op, k]);
  }
  return out.slice(0, 32);
};

const runGlyphVM = (flatTape, i) => {
  let a = i & 255;
  for (const [op, k] of flatTape) {
    if (op === '⊕') a = (a ^ k) & 255;
    else if (op === '⊞') a = (a + k) & 255;
    else if (op === '⊘') a = a % ((k % 31) + 2);
    else if (op === '↻') { const r = k & 7; a = ((a << r) | (a >>> (8 - r))) & 255; }
    else if (op === '×') a = (a * ((k & 15) | 1)) & 255;
    else if (op === '⧖') a = (a ^ ((i * (k | 1)) & 255)) & 255;
    else if (op === '∿') a = (a < 128 ? a * 2 : (255 - a) * 2) & 255;
    else if (op === '⊖') a = (a - k) & 255;
  }
  return a;
};

const evaluate = (tape, macros, target) => {
  const flat = expandTape(tape, macros);
  let err = 0;
  for (let i = 0; i < 16; i++) err += Math.abs(runGlyphVM(flat, i) - target[i]);
  return Number((1 - err / (16 * 255)).toFixed(4));
};

const mutateTape = (tape, macros) => {
  const next = tape.map(([o, k]) => [o, k]);
  const pool = [...BASE_OPS, ...Object.keys(macros)];
  const mode = randInt(3);
  if (mode === 0 && next.length < 16) next.splice(randInt(next.length + 1), 0, [pool[randInt(pool.length)], randInt(256)]);
  else if (mode === 1 && next.length > 2) next.splice(randInt(next.length), 1);
  else {
    const idx = randInt(next.length);
    next[idx] = [pool[randInt(pool.length)], randInt(256)];
  }
  return next;
};

const prevScore = evaluate(dna.orgB.tape, dna.orgB.macros, genTarget(dna.orgA));
let regime = 'GOLDILOCKS_COEVOLVE';

if (prevScore > 0.85) {
  regime = 'B_DOMINATED_BOOST_A';
  dna.orgA.history.push({ freq: dna.orgA.freq, phase: dna.orgA.phase, mask: dna.orgA.mask, scale: dna.orgA.scale });
  dna.orgA.history = dna.orgA.history.slice(-8);
  dna.orgA.freq = ((dna.orgA.freq + randInt(7) + 1) % 31) + 1;
  dna.orgA.phase = (dna.orgA.phase + randInt(64)) & 255;
  dna.orgA.mask = (dna.orgA.mask ^ randInt(256)) & 255;
  dna.orgA.scale = ((dna.orgA.scale + randInt(5) + 1) % 15) + 1;
} else if (prevScore < 0.35) {
  regime = 'A_DOMINATED_DAMP_A';
  if (dna.orgA.history.length > 0) {
    const prev = dna.orgA.history.pop();
    Object.assign(dna.orgA, prev);
  }
}

const target = genTarget(dna.orgA);
let bestTape = dna.orgB.tape;
let bestScore = evaluate(bestTape, dna.orgB.macros, target);
const budget = prevScore > 0.85 ? 24 : 96;

for (let step = 0; step < budget; step++) {
  const cand = mutateTape(bestTape, dna.orgB.macros);
  const s = evaluate(cand, dna.orgB.macros, target);
  if (s >= bestScore) { bestScore = s; bestTape = cand; }
}
dna.orgB.tape = bestTape;

let newMacro = null;
if (bestScore >= 0.35 && bestScore <= 0.85 && bestTape.length >= 4) {
  const idx = randInt(bestTape.length - 1);
  const pair = [bestTape[idx], bestTape[idx + 1]];
  if (!pair[0][0].startsWith('Ω') && !pair[1][0].startsWith('Ω')) {
    const mKey = `Ω${Object.keys(dna.orgB.macros).length % 8}`;
    dna.orgB.macros[mKey] = pair;
    dna.orgB.tape.splice(idx, 2, [mKey, 0]);
    newMacro = `${mKey}=${pair[0][0]}(${pair[0][1]})${pair[1][0]}(${pair[1][1]})`;
  }
}

const flat = expandTape(dna.orgB.tape, dna.orgB.macros);

const emitJS = () => `function glyphOmega(i) {\n  let a = i & 255;\n` + flat.map(([o, k]) => ({
  '⊕': `  a = (a ^ ${k}) & 255;`,
  '⊞': `  a = (a + ${k}) & 255;`,
  '⊘': `  a = a % ${(k % 31) + 2};`,
  '↻': `  a = ((a << ${k & 7}) | (a >>> ${8 - (k & 7)})) & 255;`,
  '×': `  a = (a * ${(k & 15) | 1}) & 255;`,
  '⧖': `  a = (a ^ ((i * ${k | 1}) & 255)) & 255;`,
  '∿': `  a = (a < 128 ? a * 2 : (255 - a) * 2) & 255;`,
  '⊖': `  a = (a - ${k}) & 255;`
}[o])).join('\n') + `\n  return a;\n}`;

const emitPy = () => `def glyph_omega(i: int) -> int:\n    a = i & 255\n` + flat.map(([o, k]) => ({
  '⊕': `    a = (a ^ ${k}) & 255`,
  '⊞': `    a = (a + ${k}) & 255`,
  '⊘': `    a = a % ${(k % 31) + 2}`,
  '↻': `    a = ((a << ${k & 7}) | (a >> ${8 - (k & 7)})) & 255`,
  '×': `    a = (a * ${(k & 15) | 1}) & 255`,
  '⧖': `    a = (a ^ ((i * ${k | 1}) & 255)) & 255`,
  '∿': `    a = (a * 2 if a < 128 else (255 - a) * 2) & 255`,
  '⊖': `    a = (a - ${k}) & 255`
}[o])).join('\n') + `\n    return a`;

const emitForth = () => `: GLYPH-OMEGA ( i -- a ) DUP 255 AND SWAP >R\n  ` + flat.map(([o, k]) => ({
  '⊕': `${k} XOR 255 AND`,
  '⊞': `${k} + 255 AND`,
  '⊘': `${(k % 31) + 2} MOD`,
  '↻': `DUP ${k & 7} LSHIFT SWAP ${8 - (k & 7)} RSHIFT OR 255 AND`,
  '×': `${(k & 15) | 1} * 255 AND`,
  '⧖': `R@ ${k | 1} * 255 AND XOR 255 AND`,
  '∿': `DUP 128 < IF 2 * ELSE 255 SWAP - 2 * THEN 255 AND`,
  '⊖': `${k} - 255 AND`
}[o])).join('\n  ') + `\n  R> DROP ;`;

const emitWAT = () => `(module\n  (func (export "glyph_omega") (param $i i32) (result i32)\n    (local $a i32)\n    (local.set $a (i32.and (local.get $i) (i32.const 255)))\n` + flat.map(([o, k]) => ({
  '⊕': `    (local.set $a (i32.and (i32.xor (local.get $a) (i32.const ${k})) (i32.const 255)))`,
  '⊞': `    (local.set $a (i32.and (i32.add (local.get $a) (i32.const ${k})) (i32.const 255)))`,
  '⊘': `    (local.set $a (i32.rem_u (local.get $a) (i32.const ${(k % 31) + 2})))`,
  '↻': `    (local.set $a (i32.and (i32.or (i32.shl (local.get $a) (i32.const ${k & 7})) (i32.shr_u (local.get $a) (i32.const ${8 - (k & 7)}))) (i32.const 255)))`,
  '×': `    (local.set $a (i32.and (i32.mul (local.get $a) (i32.const ${(k & 15) | 1})) (i32.const 255)))`,
  '⧖': `    (local.set $a (i32.and (i32.xor (local.get $a) (i32.and (i32.mul (local.get $i) (i32.const ${k | 1})) (i32.const 255))) (i32.const 255)))`,
  '∿': `    (local.set $a (i32.and (if (result i32) (i32.lt_u (local.get $a) (i32.const 128)) (then (i32.mul (local.get $a) (i32.const 2))) (else (i32.mul (i32.sub (i32.const 255) (local.get $a)) (i32.const 2)))) (i32.const 255)))`,
  '⊖': `    (local.set $a (i32.and (i32.sub (local.get $a) (i32.const ${k})) (i32.const 255)))`
}[o])).join('\n') + `\n    (local.get $a)))`;

const elapsedMin = (Date.now() - Date.parse(dna.lastPulse || nowIso)) / 60000;
const branchCount = elapsedMin > 60 ? 5 : elapsedMin < 5 ? 2 : 3;
const branches = Array.from({ length: branchCount }, (_, idx) =>
  createHash('sha256').update(`${sha}:${idx}:${bestScore}`).digest('hex').slice(0, 6)
);

dna.gen += 1;
dna.lastPulse = nowIso;
dna.score = bestScore;
dna.regime = regime;
dna.lineage.unshift({ gen: dna.gen, sha: sha.slice(0, 7), observer, score: bestScore, regime, macro: newMacro });
dna.lineage = dna.lineage.slice(0, 12);

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareSourceCode',
  name: `Symbiotic GLYPH-Ω Reef Gen ${dna.gen}`,
  version: String(dna.gen),
  programmingLanguage: ['JavaScript', 'Python', 'Forth', 'WebAssembly'],
  identifier: sha,
  dateModified: nowIso,
  description: `Gen ${dna.gen} (${regime}) | Score ${bestScore} | Observer ${observer}`,
  organismDna: dna
};

const tapeGlyphs = dna.orgB.tape.map(([o, k]) => `${o}${k}`).join(' ');
const jsCode = emitJS();

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>GLYPH-Ω Reef // Gen ${dna.gen} (${bestScore})</title>
  <meta name="description" content="${escapeHtml(jsonLd.description)}">
  <script id="organism-dna" type="application/ld+json">
${JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c')}
  </script>
  <style>
    body { background: #090b0f; color: #dbe2ea; font-family: ui-monospace, monospace; max-width: 820px; margin: 2rem auto; padding: 0 1rem; line-height: 1.5; }
    h1, h2 { color: #5ef2b6; margin-bottom: 0.4rem; }
    .meta { color: #8c9aa8; font-size: 0.9rem; }
    nav a { display: inline-block; margin: 0.3rem 0.6rem 0.3rem 0; padding: 0.35rem 0.7rem; border: 1px solid #2b3545; color: #5ef2b6; text-decoration: none; border-radius: 4px; }
    nav a:hover { background: #16202e; }
    canvas { width: 100%; height: 180px; background: #10141c; border: 1px solid #222a36; border-radius: 6px; margin: 1rem 0; }
    pre { background: #10141c; border: 1px solid #222a36; padding: 0.8rem; overflow-x: auto; border-radius: 6px; font-size: 0.82rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 0.8rem; }
  </style>
</head>
<body>
  <h1>GLYPH-Ω Symbiotic Reef // Gen ${dna.gen}</h1>
  <p class="meta">Observer: <strong>${escapeHtml(observer)}</strong> | Path: <code>${escapeHtml(path)}</code> | Regime: <strong>${escapeHtml(regime)}</strong> | Fit: <strong>${bestScore}</strong></p>
  <p>Active Genome: <code>${tapeGlyphs}</code></p>
  <p class="meta">Macros: <code>${Object.entries(dna.orgB.macros).map(([k, v]) => `${k}=[${v.map(x => x.join('')).join(' ')}]`).join(' | ') || 'None crystallized yet'}</code></p>
  <canvas id="scope" width="768" height="180"></canvas>
  <nav>
    <strong>Fork Trajectory (${branchCount} active branches):</strong><br>
    ${branches.map(b => `<a href="/tx/${b}">Branch 0x${b}</a>`).join('')}
  </nav>
  <h2>Compiled Polyglot Targets (Bit-Exact)</h2>
  <div class="grid">
    <div><h3>JavaScript</h3><pre>${jsCode}</pre></div>
    <div><h3>Python 3</h3><pre>${emitPy()}</pre></div>
    <div><h3>Forth</h3><pre>${emitForth()}</pre></div>
    <div><h3>WebAssembly (WAT)</h3><pre>${emitWAT()}</pre></div>
  </div>
  <article>
    <h2>Evolutionary Lineage</h2>
    <ul>
      ${dna.lineage.map(l => `<li>Gen ${l.gen} [<code>${escapeHtml(l.sha)}</code>] ${escapeHtml(l.observer)} &rarr; <strong>${l.score}</strong> (${escapeHtml(l.regime)})${l.macro ? ` &mdash; <em>Synthesized ${escapeHtml(l.macro)}</em>` : ''}</li>`).join('')}
    </ul>
  </article>
  <script>
    ${jsCode}
    const target = ${JSON.stringify(target)};
    const ctx = document.getElementById('scope').getContext('2d');
    const drawWave = (vals, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.beginPath();
      vals.forEach((v, i) => {
        const x = 24 + i * 48, y = 160 - (v / 255) * 140;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
    };
    const solved = Array.from({ length: 16 }, (_, i) => glyphOmega(i));
    drawWave(target, '#ff5c8a');
    drawWave(solved, '#5ef2b6');
  </script>
</body>
</html>`;

writeFileSync('index.html', html);
console.log(`Gen ${dna.gen} | ${regime} | Score ${bestScore} | Branches ${branchCount}`);
