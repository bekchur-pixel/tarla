import test from 'node:test';
import assert from 'node:assert/strict';
import { FarmCommentary, FARM_JOIN_LINE } from '../src/game/farmCommentary';

test('farm action lines exhaust each bag and do not repeat across refills', () => {
  const commentary = new FarmCommentary(() => 0);
  for (const action of ['tractor', 'flock', 'golden'] as const) {
    const first = Array.from({ length: 5 }, () => commentary.next(action));
    assert.equal(new Set(first).size, 5);
    assert.notEqual(commentary.next(action), first[4]);
  }
  assert.match(FARM_JOIN_LINE, /Takip ederek ve katıl yazarak/);
});
