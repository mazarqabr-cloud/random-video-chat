import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const required = ['schema_version','id','timestamp','agent','task_id','type','capture','summary'];
const captures = new Set(['full','partial','summary-only','metadata-only']);
const dir = new URL('../../ai-memory/events/', import.meta.url);
const files = (await readdir(dir)).filter((name) => name.endsWith('.jsonl')).sort();
const ids = new Set();
let count = 0;
for (const file of files) {
  const text = await readFile(join(dir.pathname, file), 'utf8');
  for (const [index, raw] of text.split('\n').entries()) {
    if (!raw.trim()) continue;
    let event;
    try { event = JSON.parse(raw); } catch { throw new Error(`${file}:${index + 1}: invalid JSON`); }
    for (const key of required) if (!(key in event)) throw new Error(`${file}:${index + 1}: missing ${key}`);
    if (event.schema_version !== '1.0.0') throw new Error(`${file}:${index + 1}: unsupported schema`);
    if (!captures.has(event.capture)) throw new Error(`${file}:${index + 1}: invalid capture`);
    if (ids.has(event.id)) throw new Error(`${file}:${index + 1}: duplicate id ${event.id}`);
    if (Number.isNaN(Date.parse(event.timestamp))) throw new Error(`${file}:${index + 1}: invalid timestamp`);
    ids.add(event.id); count += 1;
  }
}
console.log(`Validated ${count} events across ${files.length} files.`);
