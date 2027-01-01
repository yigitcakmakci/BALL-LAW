// Verilen klasörlerde, dosyanın hiçbir yerinde tanımlanmadığı hâlde kullanılan adları listeler. Node'un kendi içindeki ayrıştırıcıyı kullanır (--expose-internals)
const { readFileSync, readdirSync } = require('node:fs'), { join } = require('node:path');
if (process.argv.length < 3) process.exit(0); // npm test bu dosyayı da kendi başına çalıştırır
let parse, full;
try { ({ parse } = require('internal/deps/acorn/acorn/dist/acorn')); ({ full } = require('internal/deps/acorn/acorn-walk/dist/walk')); } catch { process.exit(3); }

const BROWSER = 'document ImageData removeEventListener localStorage sessionStorage location history navigator matchMedia requestAnimationFrame cancelAnimationFrame Image Path2D OffscreenCanvas AudioContext MediaRecorder OfflineAudioContext RTCPeerConnection WebSocket innerWidth innerHeight devicePixelRatio addEventListener getComputedStyle ResizeObserver MutationObserver ClipboardItem createImageBitmap window';
const known = new Set([...Object.getOwnPropertyNames(globalThis), ...BROWSER.split(' '), 'arguments', 'undefined']), missing = [];
let files = 0;

for (const root of process.argv.slice(2)) for (const f of readdirSync(root, { recursive: true }).filter((n) => n.endsWith('.js'))) {
  files++;
  const has = new Set(), used = new Map();
  const bind = (p) => {
    if (p?.type === 'Identifier') has.add(p.name);
    else if (p?.type === 'ObjectPattern') p.properties.forEach((q) => bind(q.value ?? q.argument));
    else if (p?.type === 'ArrayPattern') p.elements.forEach(bind);
    else if (p?.type === 'AssignmentPattern') bind(p.left);
    else if (p?.type === 'RestElement') bind(p.argument);
  };
  full(parse(readFileSync(join(root, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true }), (n) => {
    if (n.type === 'VariableDeclarator') bind(n.id);
    if (n.type === 'CatchClause') bind(n.param);
    if (/^Import.*Specifier$/.test(n.type)) has.add(n.local.name);
    if (/^(Function|Class)/.test(n.type)) bind(n.id);
    n.params?.forEach(bind);
    if (n.type === 'Identifier' && !used.has(n.name)) used.set(n.name, n.loc.start.line);
  });
  for (const [name, line] of used) if (!has.has(name) && !known.has(name)) missing.push(`${f}:${line} ${name}`);
}
console.log(JSON.stringify({ files, missing }));
