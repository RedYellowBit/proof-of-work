export function oracle(input) {
  const invalid = () => ({ error: 'INVALID_INPUT' });
  const exactKeys = (value, keys) =>
    value !== null && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length &&
    keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
  const nonnegativeSafeInteger = value => Number.isSafeInteger(value) && value >= 0;

  if (!exactKeys(input, ['gapThresholdMs', 'events']) ||
      !nonnegativeSafeInteger(input.gapThresholdMs) || !Array.isArray(input.events)) {
    return invalid();
  }

  const ids = new Set();
  for (const event of input.events) {
    if (!exactKeys(event, ['id', 'atMs', 'kind']) ||
        typeof event.id !== 'string' || event.id.length === 0 || ids.has(event.id) ||
        !nonnegativeSafeInteger(event.atMs) ||
        !['activity', 'stop', 'resume'].includes(event.kind)) {
      return invalid();
    }
    ids.add(event.id);
  }

  const compareIds = (a, b) => {
    const left = Array.from(a, c => c.codePointAt(0));
    const right = Array.from(b, c => c.codePointAt(0));
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
      if (left[i] !== right[i]) return left[i] < right[i] ? -1 : 1;
    }
    return left.length - right.length;
  };
  const events = [...input.events].sort((a, b) =>
    a.atMs === b.atMs ? compareIds(a.id, b.id) : a.atMs < b.atMs ? -1 : 1
  );
  const gaps = events.slice(1).flatMap((event, index) => {
    const previous = events[index];
    const durationMs = event.atMs - previous.atMs;
    return durationMs > input.gapThresholdMs
      ? [{ afterId: previous.id, beforeId: event.id, durationMs }]
      : [];
  });
  const paired = new Set();
  const recoveries = events.flatMap((event, index) => {
    if (event.kind !== 'resume') return [];
    const stop = events.slice(0, index).reverse().find(candidate =>
      candidate.kind === 'stop' && !paired.has(candidate.id)
    );
    if (stop) paired.add(stop.id);
    return [{ resumeId: event.id, stopId: stop ? stop.id : null }];
  });

  return {
    eventCount: events.length,
    elapsedMs: events.length < 2 ? 0 : events[events.length - 1].atMs - events[0].atMs,
    gaps,
    recoveries,
    unpairedStopIds: events.filter(event => event.kind === 'stop' && !paired.has(event.id)).map(event => event.id)
  };
}