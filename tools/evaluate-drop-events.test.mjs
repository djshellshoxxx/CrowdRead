import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateDropEvents } from './evaluate-drop-events.mjs';

test('maximizes one-to-one matches instead of choosing nearest greedily', () => {
  const result = evaluateDropEvents([0, 1], [0.6, 1.4], 0.6);
  assert.equal(result.truePositives, 2);
  assert.equal(result.f1, 1);
});
test('counts duplicate estimates and false positives', () => {
  const result = evaluateDropEvents([10], [9.9, 10, 40]);
  assert.equal(result.truePositives, 1);
  assert.equal(result.falsePositives, 2);
  assert.equal(result.matches[0].estimatedSec, 10);
  assert.equal(result.precision, 1 / 3);
});
test('counts missed events, including abstentions', () => {
  const result = evaluateDropEvents([4, 9], []);
  assert.equal(result.falseNegatives, 2);
  assert.equal(result.recall, 0);
  assert.equal(result.precision, null);
  assert.equal(result.f1, 0);
});
test('no-drop tracks distinguish silence from false alarms', () => {
  assert.equal(evaluateDropEvents([], []).f1, null);
  const result = evaluateDropEvents([], [8]);
  assert.equal(result.falsePositives, 1);
  assert.equal(result.f1, 0);
});
test('strict tolerance includes endpoints', () => {
  assert.equal(evaluateDropEvents([10], [11], 1).truePositives, 1);
  assert.equal(evaluateDropEvents([10], [11.01], 1).truePositives, 0);
});
test('rejects malformed, unordered, nonfinite and oversized inputs', () => {
  for (const bad of [[NaN], [-1], [Infinity], [86401], [2, 1], ['1'], Array(1001).fill(0)]) {
    assert.throws(() => evaluateDropEvents(bad, []));
  }
  assert.throws(() => evaluateDropEvents([], [], -1));
  assert.throws(() => evaluateDropEvents([], [], Infinity));
  assert.throws(() => evaluateDropEvents([], [], 86401));
});
test('zero tolerance matches only equal times and leaves input unchanged', () => {
  const refs = Object.freeze([1, 2]);
  const predictions = Object.freeze([1, 2.01]);
  const result = evaluateDropEvents(refs, predictions, 0);
  assert.equal(result.truePositives, 1);
  assert.equal(result.falseNegatives, 1);
  assert.equal(result.falsePositives, 1);
  assert.equal(result.meanAbsoluteErrorSec, 0);
});

test('matches exhaustive optimum on small deterministic generated cases', () => {
  function brute(refs, preds, tolerance, i = 0, j = 0) {
    if (i === refs.length || j === preds.length) return [0, 0];
    const options = [brute(refs, preds, tolerance, i + 1, j), brute(refs, preds, tolerance, i, j + 1)];
    const error = Math.abs(refs[i] - preds[j]);
    if (error <= tolerance) {
      const [count, cost] = brute(refs, preds, tolerance, i + 1, j + 1);
      options.push([count + 1, cost + error]);
    }
    return options.sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
  }
  let seed = 1729;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  const events = () => Array.from({length: random() % 6}, () => (random() >>> 16) % 20 / 4).sort((a,b) => a-b);
  for (let run = 0; run < 250; run++) {
    const refs = events(), preds = events(), tolerance = (random() >>> 16) % 5 / 4;
    const [count, cost] = brute(refs, preds, tolerance);
    const result = evaluateDropEvents(refs, preds, tolerance);
    assert.equal(result.truePositives, count);
    assert.equal(result.meanAbsoluteErrorSec, count ? cost / count : null);
  }
});
