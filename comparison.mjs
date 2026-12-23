function count(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function metrics({ tp, fp, tn, fn }) {
  if (![tp, fp, tn, fn].every(count)) throw new TypeError('Invalid counts');
  const ratio = (numerator, denominator) => denominator === 0 ? null : numerator / denominator;
  return {
    tp, fp, tn, fn,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
    fpr: ratio(fp, fp + tn),
    fnr: ratio(fn, fn + tp),
    pairs: (tp + fp + tn + fn) / 2
  };
}

export function compare(rows) {
  if (!Array.isArray(rows)) throw new TypeError('Invalid rows');
  const baseline = { tp: 0, fp: 0, tn: 0, fn: 0 };
  const candidate = { tp: 0, fp: 0, tn: 0, fn: 0 };

  function record(counts, predicted, actual, n) {
    const key = predicted ? ['fp','tp'][Number(actual)] : ['tn','fn'][Number(actual)];
    counts[key] += n;
    if (!Number.isSafeInteger(counts[key])) throw new RangeError('Count exceeds safe integer range');
  }

  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 5 || !Array.from(row).every(count) || row[3] > 2 || row[4] < 1) {
      throw new TypeError('Invalid row');
    }
    const [bikes, docks, priorBikes, observed, n] = row;
    const b = BigInt(bikes), d = BigInt(docks), p = BigInt(priorBikes);
    const empty = 2n * b <= p + 1n;
    const full = d + p <= b + 1n;
    const candidateEmpty = empty && !(bikes >= 4 && 2n * b === p + 1n);
    for (const [counts, predictsEmpty] of [[baseline, empty], [candidate, candidateEmpty]]) {
      record(counts, predictsEmpty, observed === 1, n);
      record(counts, full, observed === 2, n);
    }
  }
  return { baseline: metrics(baseline), candidate: metrics(candidate) };
}
