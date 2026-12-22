export function morning(state, events) {
  const results = state?.tests?.results ?? [];
  const findings = state?.review?.findings;
  const passed = results.filter(result => result?.passed === true).length;
  const total = results.length;
  const status = state?.review?.approved === true ? 'approved' : state?.review?.approved === false ? 'not approved' : 'unknown';
  const history = events ?? [];
  const text = value => Array.isArray(value) ? value.join(', ') || 'none' : value ?? 'not provided';
  return [
    `Status: ${status}`,
    `First timestamp: ${history[0]?.at ?? 'not available'}`,
    `Last timestamp: ${history[history.length - 1]?.at ?? 'not available'}`,
    `Recovery events: ${history.filter(entry => entry?.event === 'recovered').length}`,
    `Problem: ${text(state?.plan?.problem)}`,
    `Tests: ${passed} passed / ${total} total`,
    `Review findings: ${text(findings)}`,
    `Limitations: ${text(state?.report?.limitations)}`,
    `Pitch: ${text(state?.report?.pitch)}`
  ].join('\n');
}