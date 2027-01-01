// JM Locale Sync — strict string-catalog JSON parser and comparison engine.
export const LIMITS = Object.freeze({ characters: 1048576, depth: 48, entries: 20000 });
const pointer = (parts) => '/' + parts.map(p => p.replace(/~/g, '~0').replace(/\//g, '~1')).join('/');
export function parseCatalog(text) {
  if (typeof text !== 'string' || text.length > LIMITS.characters) throw new Error('Expected JSON text of at most 1,048,576 characters.');
  let i = 0, entries = 0;
  const output = new Map();
  const whitespace = () => { while (i < text.length && /[ \n\r\t]/.test(text[i])) i++; };
  const fail = (message) => { throw new Error(message + ' (character ' + (i + 1) + ')'); };
  function readString() {
    whitespace();
    if (text[i] !== '"') fail('Expected a JSON string');
    const start = i++;
    while (i < text.length) {
      const c = text[i++];
      if (c === '\\') { i++; continue; }
      if (c === '"') {
        try { return JSON.parse(text.slice(start, i)); }
        catch { fail('Invalid JSON string'); }
      }
    }
    fail('Unterminated JSON string');
  }
  function object(path, depth) {
    if (depth > LIMITS.depth) fail('Maximum nesting depth exceeded');
    whitespace();
    if (text[i++] !== '{') fail('Expected a JSON object');
    whitespace();
    if (text[i] === '}') { i++; return; }
    const keys = new Set();
    while (i < text.length) {
      if (++entries > LIMITS.entries) fail('Maximum entry count exceeded');
      const key = readString();
      if (keys.has(key)) fail('Duplicate key: ' + pointer([...path, key]));
      keys.add(key);
      whitespace();
      if (text[i++] !== ':') fail('Expected colon');
      whitespace();
      const next = [...path, key];
      if (text[i] === '{') object(next, depth + 1);
      else if (text[i] === '"') output.set(pointer(next), readString());
      else fail('Only nested objects and string values are supported at ' + pointer(next));
      whitespace();
      if (text[i] === '}') { i++; return; }
      if (text[i++] !== ',') fail('Expected comma or closing brace');
    }
    fail('Unterminated object');
  }
  if (text.charCodeAt(0) === 0xfeff) i++;
  object([], 1);
  whitespace();
  if (i !== text.length) fail('Unexpected trailing content');
  return output;
}
export function placeholders(value) {
  // Simple named single- and double-brace tokens only. Full ICU grammar is out of scope.
  const result = new Set();
  const re = /\{\{\s*([A-Za-z_][A-Za-z0-9_.-]*)\s*\}\}|\{\s*([A-Za-z_][A-Za-z0-9_.-]*)\s*\}/g;
  for (const m of value.matchAll(re)) {
    if (value[m.index - 1] === '{' || value[m.index + m[0].length] === '}') continue;
    // Preserve delimiter convention as well as the name.
    result.add(m[1] ? '{{' + m[1] + '}}' : '{' + m[2] + '}');
  }
  return [...result].sort();
}
export function compareCatalogs(source, target) {
  const a = parseCatalog(source), b = parseCatalog(target);
  const findings = [];
  let matched = 0;
  const add = (kind, key, detail = {}) => findings.push({ kind, key, ...detail });
  for (const [key, value] of a) {
    if (!b.has(key)) { add('missing', key); continue; }
    let clean = true;
    const translated = b.get(key);
    if (value.trim() && !translated.trim()) { add('blank', key); clean = false; }
    const before = placeholders(value), after = placeholders(translated);
    const beforeSet = new Set(before), afterSet = new Set(after);
    const absent = before.filter(x => !afterSet.has(x)), unexpected = after.filter(x => !beforeSet.has(x));
    if (absent.length || unexpected.length) { add('placeholder', key, { missing: absent, extra: unexpected }); clean = false; }
    if (clean) matched++;
  }
  for (const key of b.keys()) if (!a.has(key)) add('extra', key);
  const counts = { missing: 0, extra: 0, blank: 0, placeholder: 0 };
  for (const f of findings) counts[f.kind]++;
  return { schemaVersion: 1, sourceKeys: a.size, targetKeys: b.size, matched, coverage: a.size ? Math.round(matched / a.size * 100) : null, counts, findings };
}

export function reportCsv({ findings }) {
  function cell(value) {
    const safe = /^[\t\r\n]|^\s*[=+@\-＝＋＠－]/u.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const rows = findings.map(({ kind, key, missing = [], extra = [] }) =>
    [kind, key, missing.join(', '), extra.join(', ')].map(cell).join(','));
  return ['kind,key,missing,extra', ...rows].join('\r\n') + '\r\n';
}
