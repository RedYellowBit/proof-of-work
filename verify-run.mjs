import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export function summarize(events) {
  if (!Array.isArray(events) || events.length < 2) throw Error('Invalid log');
  const fail = () => { throw Error('Invalid log'); };
  const stamp = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) fail();
    const time = Date.parse(value);
    if (!Number.isFinite(time) || new Date(time).toISOString() !== value.replace(/Z$/, value.includes('.') ? 'Z' : '.000Z')) fail();
    return time;
  };
  const start = events[0], end = events[events.length - 1];
  if (!start || start.role !== 'omega' || start.event !== 'monitor started' ||
      !end || end.role !== 'omega' || end.event !== 'observation complete') fail();
  const totals = { tested: 0, resolved: 0, hits: 0, falseWarnings: 0, missed: 0 };
  const stageMs = {scout:0,architect:0,reviewer:0};
  const seen = new Set();
  let previous = -Infinity, first, last, batches = 0, longestGapSeconds = 0;
  let phase = 0, source, completions = 0;
  for (let i = 0; i < events.length; i++) {
    const entry = events[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail();
    const time = stamp(entry.at);
    if (time < previous) fail();
    previous = time;
    if (i === 0) continue;
    if (entry.role === 'omega' && entry.event === 'observation complete') {
      if (phase !== 0) fail();
      completions++;
      continue;
    }
    if (completions) fail();
    if (entry.event === 'source unchanged' && entry.role === 'scout' && phase === 0) continue;
    if (entry.event !== 'handoff' || typeof entry.role !== 'string' || !entry.role ||
        !Number.isFinite(entry.durationMs) || entry.durationMs < 0 ||
        typeof entry.sourceTime !== 'number' || !Number.isFinite(entry.sourceTime)) fail();
    if (!['scout', 'architect', 'reviewer'].includes(entry.role)) fail();
    stageMs[entry.role] += entry.durationMs;
    if (entry.role === 'scout') {
      if (phase !== 0) fail();
      source = entry.sourceTime;
      phase = 1;
    } else if (entry.role === 'architect') {
      if (phase !== 1 || entry.sourceTime !== source) fail();
      phase = 2;
    } else {
      if (seen.has(entry.sourceTime)) fail();
      seen.add(entry.sourceTime);
      const metrics = entry.metrics;
      if (!metrics || typeof metrics !== 'object' || Array.isArray(metrics)) fail();
      for (const key of Object.keys(totals)) {
        if (!Number.isSafeInteger(metrics[key]) || metrics[key] < 0) fail();
      }
      if (metrics.tested > 0) {
        if (phase !== 2 || entry.sourceTime !== source) fail();
        if (last !== undefined) longestGapSeconds = Math.max(longestGapSeconds, (time - last) / 1000);
        if (first === undefined) first = time;
        last = time;
        batches++;
        for (const key of Object.keys(totals)) {
          totals[key] += metrics[key];
          if (!Number.isSafeInteger(totals[key])) fail();
        }
      } else if (phase !== 0 && (phase !== 2 || entry.sourceTime !== source)) fail();
      phase = 0;
      source = undefined;
    }
  }
  if (phase !== 0 || !batches) fail();
  return { first: new Date(first).toISOString(), last: new Date(last).toISOString(), batches,
    spanSeconds: (last - first) / 1000, longestGapSeconds, ...totals, stageMs, completions };
}
export function publicLog(){
  return readFileSync(new URL('./runs/public/mobility.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>JSON.parse(line))
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(JSON.stringify(summarize(publicLog()),null,2))
}
