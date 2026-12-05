import { readAllEvents, validateEvent, captureProfile } from './lib.mjs';

const dir = new URL('../../ai-memory/events/', import.meta.url).pathname;
const events = await readAllEvents(dir);
const ids = new Set();
const problems = [];
for (const e of events) {
  for (const p of validateEvent(e)) problems.push(`${e.__file}:${e.__line}: ${p}`);
  if (ids.has(e.id)) problems.push(`${e.__file}:${e.__line}: duplicate id ${e.id}`);
  ids.add(e.id);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`Validated ${events.length} events. Capture profile: ${JSON.stringify(captureProfile(events))}`);
