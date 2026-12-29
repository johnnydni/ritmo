#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════
   RITMO → iOS: Inhalte als JSON exportieren.

   Liest die Inhalte (Bibel, Spielstile, Quiz, FAQ, Recht, Newsletter,
   Events, Hintergruende, Formate, Spielzuege) aus den JS-Quellen und
   schreibt sie als JSON nach docs/ios/content/. Kein Build, kein
   Browser.

   Aufruf (im Repo-Wurzelverzeichnis, nach `npm install`):
     node docs/ios/tools/export-content.mjs            # → docs/ios/content/
     node docs/ios/tools/export-content.mjs /pfad/out  # anderes Ziel

   Zwei Wege:
   1. Reine Datenmodule (padelStyles.js, legal.js, …) werden einfach
      importiert — sie haben keine Browser-Abhaengigkeit.
   2. Der Fliesstext von Regelwerk und Journey steht als JSX in
      src/App.jsx. Er wird mit @babel/parser (kommt mit
      @vitejs/plugin-react, also nach `npm install` da) geparst und
      in Bloecke uebersetzt:
        RulesH   → {"h": "…"}
        RulesP   → {"p": "…"}          (**fett** fuer RulesB/<strong>)
        RulesUl  → {"ul": ["…", …]}
        RulesDef → {"def": "Begriff", "text": "…"}
        sonstige Textcontainer → {"p": "…"}, SectionTitle → {"h": "…"}
        X.map(…) → {"list": "X"} (die Daten stehen unter `data`)
        <Komponente/> ohne Text → {"component": "Name"}
═══════════════════════════════════════════════════════════════ */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// Repo-Wurzel finden: nach oben gehen, bis src/App.jsx da ist.
const isRepo = d => { try { readFileSync(join(d, 'src/App.jsx')); return true; } catch { return false; } };
let ROOT = null;
for (let d = HERE, i = 0; i < 6 && !ROOT; i++, d = resolve(d, '..')) if (isRepo(d)) ROOT = d;
if (!ROOT && isRepo(process.cwd())) ROOT = process.cwd();
if (!ROOT) { console.error('Repo nicht gefunden (src/App.jsx) — im Repo-Wurzelverzeichnis aufrufen.'); process.exit(1); }
const SRC = join(ROOT, 'src');
const OUT = resolve(process.argv[2] || join(ROOT, 'docs/ios/content'));
mkdirSync(OUT, { recursive: true });

const req = createRequire(join(ROOT, 'package.json'));
let babel;
try { babel = req('@babel/parser'); }
catch { console.error('@babel/parser fehlt — erst `npm install` im Repo ausführen.'); process.exit(1); }

const imp = async f => import(pathToFileURL(join(SRC, f)).href);
const write = (name, data) => {
  writeFileSync(join(OUT, name), JSON.stringify(data, null, 2) + '\n');
  console.log('  ✓', name);
};

/* ── 1. Reine Datenmodule ───────────────────────────────────── */
const styles = await imp('padelStyles.js');
const skills = await imp('skillDescriptions.js');
const legal = await imp('legal.js');
const whatsNew = await imp('whatsNew.js');
const events = await imp('events.js');
const wallpapers = await imp('wallpapers.js');
const plays = await imp('stylePlays.js');
const tourney = await imp('tournament.js');
const utils = await imp('utils.js');
let tactics = null;
try { tactics = await imp('tactics3d.js'); } catch (e) { console.warn('  ! tactics3d.js nicht ladbar (three fehlt?) — übersprungen'); }

/* ── 2. App.jsx parsen ──────────────────────────────────────── */
const code = readFileSync(join(SRC, 'App.jsx'), 'utf8');
const ast = babel.parse(code, { sourceType: 'module', plugins: ['jsx'] });
const lineOf = n => n?.loc?.start?.line;

// Top-Level-Deklarationen nach Namen
const decls = new Map();
for (const st of ast.program.body) {
  const d = st.type === 'ExportNamedDeclaration' ? st.declaration : st;
  if (!d) continue;
  if (d.type === 'FunctionDeclaration' && d.id) decls.set(d.id.name, d);
  if (d.type === 'VariableDeclaration') for (const v of d.declarations) if (v.id?.name) decls.set(v.id.name, v);
}

const jsxName = n => {
  const o = n.openingElement?.name;
  if (!o) return null;
  if (o.type === 'JSXIdentifier') return o.name;
  if (o.type === 'JSXMemberExpression') return `${o.object.name}.${o.property.name}`;
  return null;
};
const attr = (el, name) => el.openingElement.attributes.find(a => a.type === 'JSXAttribute' && a.name.name === name);

/* Literale auswerten (Strings, Zahlen, Arrays, Objekte). JSX → {"jsx": Name}. */
function evalNode(n) {
  if (!n) return null;
  switch (n.type) {
    case 'StringLiteral': return n.value;
    case 'NumericLiteral': return n.value;
    case 'BooleanLiteral': return n.value;
    case 'NullLiteral': return null;
    case 'TemplateLiteral': return n.quasis.map(q => q.value.cooked).join('${…}');
    case 'UnaryExpression': { const v = evalNode(n.argument); return n.operator === '-' && typeof v === 'number' ? -v : v; }
    case 'BinaryExpression': {
      const a = evalNode(n.left), b = evalNode(n.right);
      if (typeof a === 'number' && typeof b === 'number') return n.operator === '/' ? a / b : n.operator === '*' ? a * b : n.operator === '+' ? a + b : n.operator === '-' ? a - b : null;
      return null;
    }
    case 'ArrayExpression': return n.elements.map(evalNode);
    case 'ObjectExpression': {
      const o = {};
      for (const p of n.properties) if (p.type === 'ObjectProperty') {
        const k = p.key.name ?? p.key.value;
        const v = evalNode(p.value);
        if (k === 'icon' && v && v.jsx) { o.icon = v.jsx; continue; }
        o[k] = v;
      }
      return o;
    }
    case 'JSXElement': return { jsx: jsxName(n) };
    case 'Identifier': return { ref: n.name };
    case 'MemberExpression': return { ref: code.slice(n.start, n.end) };
    default: return { expr: code.slice(n.start, n.end) };
  }
}
const evalDecl = name => { const d = decls.get(name); return d ? evalNode(d.init) : undefined; };

/* Inline-Text einer JSX-Kinderliste flach machen. null = enthaelt Blockelemente. */
const INLINE = new Set(['RulesB', 'strong', 'b', 'em', 'span', 'i']);
function inlineText(children) {
  let s = '';
  for (const c of children) {
    if (c.type === 'JSXText') s += c.value;
    else if (c.type === 'JSXExpressionContainer') {
      const e = c.expression;
      if (e.type === 'JSXEmptyExpression') continue;
      if (e.type === 'StringLiteral') s += e.value;
      else if (e.type === 'TemplateLiteral') s += evalNode(e);
      else if (e.type === 'CallExpression' && code.slice(e.start, e.end).includes(".repeat(")) continue; // Sterne
      else s += `{${code.slice(e.start, e.end)}}`;
    } else if (c.type === 'JSXElement') {
      const nm = jsxName(c);
      if (!INLINE.has(nm)) return null;
      const t = inlineText(c.children); if (t == null) return null;
      s += (nm === 'RulesB' || nm === 'strong' || nm === 'b') ? `**${t.trim()}**` : t;
    } else if (c.type === 'JSXFragment') { const t = inlineText(c.children); if (t == null) return null; s += t; }
  }
  return s.replace(/\s+/g, ' ');
}
const hasText = children => children.some(c => (c.type === 'JSXText' && c.value.trim()) ||
  (c.type === 'JSXExpressionContainer' && c.expression.type === 'StringLiteral'));

/* JSX → Bloecke */
function blocks(nodes, out = []) {
  for (const n of nodes) {
    if (n.type === 'JSXText') { const t = n.value.replace(/\s+/g, ' ').trim(); if (t) out.push({ p: t }); continue; }
    if (n.type === 'JSXFragment') { blocks(n.children, out); continue; }
    if (n.type === 'JSXExpressionContainer') {
      const e = n.expression;
      if (e.type === 'JSXEmptyExpression') continue;
      if (e.type === 'CallExpression' && e.callee.type === 'MemberExpression' && e.callee.property.name === 'map') {
        const obj = e.callee.object;
        if (obj.type === 'Identifier') out.push({ list: obj.name });
        else if (obj.type === 'ArrayExpression') out.push({ items: evalNode(obj) });
        else out.push({ list: code.slice(obj.start, obj.end) });
        continue;
      }
      if (e.type === 'LogicalExpression' || e.type === 'ConditionalExpression') {
        const parts = [e.right, e.consequent, e.alternate].filter(x => x && (x.type === 'JSXElement' || x.type === 'JSXFragment'));
        parts.forEach(p => blocks([p], out));
        continue;
      }
      if (e.type === 'JSXElement' || e.type === 'JSXFragment') { blocks([e], out); continue; }
      continue;
    }
    if (n.type !== 'JSXElement') continue;
    const nm = jsxName(n);
    const src = `src/App.jsx:${lineOf(n)}`;
    if (nm === 'RulesH' || nm === 'SectionTitle') { out.push({ h: inlineText(n.children).trim() }); continue; }
    if (nm === 'RulesP') { out.push({ p: inlineText(n.children).trim() }); continue; }
    if (nm === 'RulesUl') {
      const v = attr(n, 'items').value.expression;
      out.push({ ul: v.elements.map(el => el.type === 'StringLiteral' ? el.value : inlineText(el.children ?? []).trim()) });
      continue;
    }
    if (nm === 'RulesDef') {
      const t = attr(n, 'term').value; out.push({ def: t.type === 'StringLiteral' ? t.value : evalNode(t.expression), text: inlineText(n.children).trim() });
      continue;
    }
    if (/^[A-Z]/.test(nm) && !hasText(n.children) && !n.children.some(c => c.type === 'JSXElement')) {
      out.push({ component: nm, src }); continue;
    }
    // Container: nur Text → Absatz, sonst tiefer
    const t = hasText(n.children) ? inlineText(n.children) : null;
    if (t != null && t.trim()) { out.push({ p: t.trim() }); continue; }
    blocks(n.children, out);
  }
  return out;
}

/* Wurzel-JSX einer Funktionskomponente (das return) */
function rootJSX(fn) {
  let found = null;
  const visit = n => {
    if (!n || found) return;
    if (n.type === 'ReturnStatement' && n.argument && (n.argument.type === 'JSXElement')) { found = n.argument; return; }
    for (const k in n) { const v = n[k]; if (k === 'loc') continue;
      if (Array.isArray(v)) v.forEach(x => x && typeof x.type === 'string' && visit(x));
      else if (v && typeof v.type === 'string') visit(v); }
  };
  visit(fn.body ?? fn.init?.body);
  return found;
}

function chapter(compName, meta) {
  const fn = decls.get(compName);
  if (!fn) return { ...meta, error: `Komponente ${compName} nicht gefunden` };
  const root = rootJSX(fn);
  const vis = attr(root, 'visual');
  let visual = null;
  if (vis) {
    const e = vis.value.expression;
    // <RuleVisual id="x"><SceneX/></RuleVisual> oder <SceneX targets/>
    const inner = jsxName(e) === 'RuleVisual' ? e.children.find(c => c.type === 'JSXElement') : e;
    visual = { scene: jsxName(inner), props: Object.fromEntries(inner.openingElement.attributes.map(a => [a.name.name, a.value ? evalNode(a.value.expression ?? a.value) : true])), threeD: jsxName(e) === 'RuleVisual' };
  }
  const head = {};
  for (const k of ['title', 'sub']) { const a = attr(root, k); if (a) head[k] = a.value.type === 'StringLiteral' ? a.value.value : evalNode(a.value.expression); }
  return { ...meta, ...head, component: compName, src: `src/App.jsx:${lineOf(fn)}`, visual, blocks: blocks(root.children) };
}

const compMap = name => Object.fromEntries(decls.get(name).init.properties.map(p => [p.key.name, p.value.name]));
const RULES_COMPS = compMap('RULES_COMPS'), JOURNEY_COMPS = compMap('JOURNEY_COMPS');
const RULES_CHAPTERS = evalDecl('RULES_CHAPTERS'), JOURNEY_CHAPTERS = evalDecl('JOURNEY_CHAPTERS');

/* Glossar: das `shots`-Array steht in der Funktion */
function localArray(fnName, varName) {
  const fn = decls.get(fnName); let v = null;
  const visit = n => { if (!n || v) return;
    if (n.type === 'VariableDeclarator' && n.id?.name === varName) { v = evalNode(n.init); return; }
    for (const k in n) { if (k === 'loc') continue; const x = n[k];
      if (Array.isArray(x)) x.forEach(y => y && typeof y.type === 'string' && visit(y));
      else if (x && typeof x.type === 'string') visit(x); } };
  visit(fn.body); return v;
}
/* Props einer Wrapper-Komponente (z. B. RulesLanding → WissenLanding) */
function wrapperProps(fnName) {
  const r = rootJSX(decls.get(fnName)); const o = { component: jsxName(r), src: `src/App.jsx:${lineOf(decls.get(fnName))}` };
  for (const a of r.openingElement.attributes) if (a.type === 'JSXAttribute' && a.value) {
    const v = a.value.type === 'StringLiteral' ? a.value.value : evalNode(a.value.expression);
    if (typeof v === 'string' || (v && v.jsx)) o[a.name.name] = v.jsx ? { jsx: v.jsx } : v;
  }
  return o;
}
/* HubBigCards der Bibel */
function hubCards(fnName) {
  const out = []; const visit = n => { if (!n) return;
    if (n.type === 'JSXElement' && jsxName(n) === 'HubBigCard') {
      const g = k => { const a = attr(n, k); return a ? (a.value.type === 'StringLiteral' ? a.value.value : evalNode(a.value.expression)) : null; };
      out.push({ title: g('title'), desc: g('desc'), icon: g('icon')?.jsx, action: code.slice(attr(n, 'onClick').value.expression.start, attr(n, 'onClick').value.expression.end) });
    }
    for (const k in n) { if (k === 'loc') continue; const x = n[k];
      if (Array.isArray(x)) x.forEach(y => y && typeof y.type === 'string' && visit(y));
      else if (x && typeof x.type === 'string') visit(x); } };
  visit(decls.get(fnName).body); return out;
}

const rulesChapters = RULES_CHAPTERS.map(c => chapter(RULES_COMPS[c.id], c));
// "Weitere Formate" liest FORMAT_RULES zur Laufzeit — hier ausschreiben.
const fm = rulesChapters.find(c => c.id === 'formate');
if (fm) {
  const ids = ['teamamericano', 'teammexicano', 'mixicano', 'kingofcourt', 'knockout'];
  fm.blocks = [fm.blocks.find(b => b.p), ...ids.flatMap(id => [{ h: tourney.FORMATS[id].name }, ...tourney.FORMAT_RULES[id].map(([k, v]) => ({ def: k, text: v }))])];
  fm.note = 'Erzeugt aus FORMATS/FORMAT_RULES (src/tournament.js) — dieselben Saetze wie im Info-Aufklapper des Konfigurators.';
}
const journeyChapters = JOURNEY_CHAPTERS.map(c => c.id === 'spielstile'
  ? { ...c, note: 'Eigene Unterseite (journey-spielstile), blaettert nicht mit. Inhalte: styles.json.' }
  : chapter(JOURNEY_COMPS[c.id], c));
// RITMO DNA: die drei Beispielkarten sind freie divs — als Struktur ausschreiben.
const dna = journeyChapters.find(c => c.id === 'ritmodna');
if (dna) {
  dna.visual = { custom: 'Wortmarke: „RITMO“ (weiss) + „DNA“ (orange), je 40 pt / 900, darunter „Kenne deinen Stil. Finde deinen Rhythmus.“ (13 pt, t2)' };
  const a = dna.blocks.findIndex(b => b.h === 'Beispiele'), z = dna.blocks.findIndex(b => b.h === 'So funktioniert RITMO DNA');
  if (a >= 0 && z > a) {
    const ps = dna.blocks.slice(a + 1, z).map(b => b.p), ex = [];
    const pill = t => { const id = t.split(' ')[0].toLowerCase(); return { label: t, color: styles.PADEL_STYLES[id]?.accent }; };
    for (let i = 0; i + 5 < ps.length; i += 6) ex.push({ title: ps[i], tier: ps[i + 1], tierColor: styles.MATCH_TIER_META[ps[i + 1][0]]?.color,
      left: pill(ps[i + 2]), op: ps[i + 3], right: pill(ps[i + 4]), text: ps[i + 5] });
    dna.blocks.splice(a + 1, z - a - 1, { examples: ex });
  }
  const w = dna.blocks.findIndex(b => b.p && b.p.startsWith('Warum?'));
  if (w >= 0) dna.blocks[w] = { note: dna.blocks[w].p.replace(/^Warum\? /, ''), label: 'Warum?' };
}

write('bibel.json', {
  _source: 'src/App.jsx (Bibel, Regelwerk, Journey) — erzeugt von docs/ios/tools/export-content.mjs',
  hub: { kicker: 'Wissen', title: 'Bibel', subtitle: 'Regeln, Taktik und alles dazwischen.', cards: hubCards('RitmoBibel'), tacticsVisible: false },
  landings: { rules: wrapperProps('RulesLanding'), journey: wrapperProps('JourneyLanding') },
  rules: { ...wrapperProps('Rules'), order: RULES_CHAPTERS.map(c => c.id), chapters: rulesChapters },
  journey: { ...wrapperProps('Journey'), order: JOURNEY_CHAPTERS.map(c => c.id).filter(id => id !== 'spielstile'), chapters: journeyChapters },
  data: {
    shots: localArray('RulesGlossar', 'shots'),
    RACKET_SHAPES: evalDecl('RACKET_SHAPES'),
    RACKET_RATIO: evalDecl('RACKET_RATIO'),
    MATCHING_LEVELS: evalDecl('MATCHING_LEVELS'),
    MATCH_TIERS: evalDecl('MATCH_TIERS'),
    PLAYER_LEVELS: evalDecl('PLAYER_LEVELS'),
  },
});
write('faq.json', { _source: `src/App.jsx:${lineOf(decls.get('APP_FAQ'))} (APP_FAQ)`, groups: evalDecl('APP_FAQ') });

/* ── 3. Datenmodule schreiben ───────────────────────────────── */
write('styles.json', {
  _source: 'src/padelStyles.js',
  STYLE_ORDER: styles.STYLE_ORDER, STYLE_SCALES: styles.STYLE_SCALES,
  PADEL_STYLES: styles.PADEL_STYLES, STYLE_GUIDE: styles.STYLE_GUIDE,
  STYLE_IMAGES: styles.STYLE_IMAGES, MATCH_TIER_META: styles.MATCH_TIER_META,
});
write('quiz.json', {
  _source: 'src/padelStyles.js (PADEL_QUIZ, computeStyle/computeStyles)',
  scoring: 'Jede Antwort ist eine Stimme fuer ihren Buchstaben (Gewicht 1). Primaer = meiste Stimmen, bei Gleichstand der fruehere Buchstabe (a vor b …). Sekundaer = zweitmeiste Stimmen mit mindestens 1.',
  answerToStyle: { a: 'chico', b: 'toro', c: 'individuoso', d: 'muro', e: 'fantasma', f: 'motor', g: 'hysterica' },
  questions: styles.PADEL_QUIZ,
});
write('skills.json', { _source: 'src/skillDescriptions.js', SKILL_DESCRIPTIONS: skills.SKILL_DESCRIPTIONS });
write('legal.json', { _source: 'src/legal.js', STAND: legal.STAND, OPERATOR: legal.OPERATOR, LEGAL_SECTIONS: legal.LEGAL_SECTIONS,
  _hint: 'OPERATOR enthaelt Platzhalter in [eckigen Klammern] — vor dem Launch ausfuellen. Der Impressum-Abschnitt ist mit diesen Werten vorgerendert; in Swift besser aus OPERATOR neu zusammensetzen.' });
write('whatsnew.json', { _source: 'src/whatsNew.js', RELEASES: whatsNew.RELEASES });
write('events.json', { _source: 'src/events.js', EVENTS: events.EVENTS });
write('wallpapers.json', { _source: 'src/wallpapers.js', WALLPAPERS: wallpapers.WALLPAPERS, GRAIN_URL: wallpapers.GRAIN_URL });
write('covers.json', { _source: 'src/utils.js (COVERS, COVER_MAX)', COVERS: utils.COVERS, COVER_MAX: utils.COVER_MAX });
write('formats.json', { _source: 'src/tournament.js', FORMATS: tourney.FORMATS, FORMAT_RULES: tourney.FORMAT_RULES, WIN_LINES: tourney.WIN_LINES });
write('style-plays.json', { _source: 'src/stylePlays.js', STYLE_PLAYS: plays.STYLE_PLAYS,
  example_scenesFor_toro_muro_vs_motor_fantasma: plays.scenesFor(['toro', 'muro'], ['motor', 'fantasma']),
  example_defaultTeams_toro: plays.defaultTeams('toro') });
if (tactics) write('tactics-plays.json', { _source: 'src/tactics3d.js', PLAYS: tactics.PLAYS, WEATHERS: tactics.WEATHERS });
console.log(`Fertig → ${OUT}`);
