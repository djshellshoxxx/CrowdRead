/** Match chronological drop events, maximizing match count then minimizing total absolute timing error.
 *  Times are sorted seconds in [0, 86400]; duplicate estimates remain separate events.
 *  Null metrics have no denominator. This is an evaluator, not an audio detector.
 */
export function evaluateDropEvents(reference, estimated, toleranceSec = 1) {
  for (const times of [reference, estimated]) {
    if (!Array.isArray(times) || times.length > 1000) throw new RangeError('Expected at most 1000 events');
    for (let i = 0; i < times.length; i++) {
      if (!Number.isFinite(times[i]) || times[i] < 0 || times[i] > 86400 || (i && times[i] < times[i - 1])) {
        throw new RangeError('Events must be finite, sorted and within 24 hours');
      }
    }
  }
  if (!Number.isFinite(toleranceSec) || toleranceSec < 0 || toleranceSec > 86400) throw new RangeError('Invalid tolerance');
  const n = reference.length, m = estimated.length, width = m + 1;
  const counts = new Uint16Array((n + 1) * width);
  const costs = new Float64Array(counts.length);
  const moves = new Uint8Array(counts.length);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const k = i * width + j, up = k - width, left = k - 1, diag = up - 1;
      let count = counts[up], cost = costs[up], move = 1;
      if (counts[left] > count || (counts[left] === count && costs[left] < cost)) {
        count = counts[left]; cost = costs[left]; move = 2;
      }
      const error = Math.abs(reference[i - 1] - estimated[j - 1]);
      if (error <= toleranceSec) {
        const c = counts[diag] + 1, e = costs[diag] + error;
        if (c > count || (c === count && e <= cost)) { count = c; cost = e; move = 3; }
      }
      counts[k] = count; costs[k] = cost; moves[k] = move;
    }
  }
  const matches = [];
  let i = n, j = m;
  while (i && j) {
    const move = moves[i * width + j];
    if (move === 3) {
      const referenceSec = reference[--i], estimatedSec = estimated[--j];
      matches.push({ referenceSec, estimatedSec, errorSec: estimatedSec - referenceSec });
    } else if (move === 1) i--;
    else j--;
  }
  matches.reverse();
  const tp = matches.length, fp = m - tp, fn = n - tp;
  return { truePositives: tp, falsePositives: fp, falseNegatives: fn,
    precision: m ? tp / m : null, recall: n ? tp / n : null,
    f1: n + m ? 2 * tp / (n + m) : null,
    meanAbsoluteErrorSec: tp ? costs[n * width + m] / tp : null, matches };
}
