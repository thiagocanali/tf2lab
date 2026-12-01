import test from 'node:test'
import assert from 'node:assert/strict'
import { additiveMetric, observedKd, observedMatchResult, observedNonNegativeNumber, observedPerMinute } from '../server/utils/player-analytics.ts'

test('K/D uses observed kills and deaths, without a fabricated denominator', () => {
  assert.equal(observedKd(20, 10), 2)
  assert.equal(observedKd(0, 0), 0)
  assert.equal(observedKd(10, 0), undefined)
  assert.equal(observedKd(-1, 2), undefined)
  assert.equal(observedKd(1, Number.NaN), undefined)
})

test('win, loss and draw require both team scores', () => {
  const teams = { Red: { score: 5 }, Blue: { score: 3 } }
  assert.equal(observedMatchResult(teams, 'Red'), 'Victory')
  assert.equal(observedMatchResult(teams, 'Blue'), 'Defeat')
  assert.equal(observedMatchResult({ Red: { score: 2 }, Blue: { score: 2 } }, 'Red'), 'Draw')
  assert.equal(observedMatchResult({ Red: { score: 2 } }, 'Red'), 'Result unavailable')
  assert.equal(observedMatchResult({ Red: { score: 0 }, Blue: { score: 1 } }, 'Purple'), 'Result unavailable')
  assert.equal(observedMatchResult({ Red: { score: '' }, Blue: { score: 1 } }, 'Red'), 'Result unavailable')
})

test('numeric fields normalize decimal strings before additive aggregation', () => {
  assert.equal(observedNonNegativeNumber(' 120.5 '), 120.5)
  assert.equal(observedNonNegativeNumber(0), 0)
  assert.equal(observedNonNegativeNumber('0'), 0)
  assert.equal([20, '30', '2.5'].reduce((sum, value) => sum + additiveMetric(value), 0), 52.5)
  assert.equal([120, '150', '0'].reduce((sum, value) => sum + additiveMetric(value), 0), 270)
})

test('invalid source values never concatenate strings or poison sums', () => {
  for (const invalid of [undefined, null, '', '  ', '10x', '-1', '0x10', '1e4', -1, Infinity, NaN, true, {}, []]) {
    assert.equal(observedNonNegativeNumber(invalid), undefined)
    assert.equal(additiveMetric(invalid), 0)
  }
  assert.equal(['10', 'bad', -5, null, 2].reduce((sum, value) => sum + additiveMetric(value), 0), 12)
})

test('per-minute metrics require valid non-zero observed duration', () => {
  assert.equal(observedPerMinute('2400', '600'), 240)
  assert.equal(observedPerMinute(0, 60), 0)
  assert.equal(observedPerMinute(200, 0), undefined)
  assert.equal(observedPerMinute(200, undefined), undefined)
  assert.equal(observedPerMinute(200, -10), undefined)
  assert.equal(observedPerMinute('bad', 60), undefined)
})


test('synthetic upstream score contracts reject coercion and preserve decimal scores', () => {
  for (const score of [true, false, [], {}, '0x10', '1e2', ' ', null, undefined, -1, Infinity, NaN]) {
    assert.equal(observedMatchResult({ Red: { score }, Blue: { score: 0 } }, 'Red'), 'Result unavailable')
    assert.equal(observedMatchResult({ Red: { score: 0 }, Blue: { score } }, 'Red'), 'Result unavailable')
  }
  assert.equal(observedMatchResult({ Red: { score: ' 5 ' }, Blue: { score: '3' } }, 'Red'), 'Victory')
  assert.equal(observedMatchResult({ Red: { score: '0' }, Blue: { score: 0 } }, 'Blue'), 'Draw')
})
