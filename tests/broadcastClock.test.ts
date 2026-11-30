import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBroadcastTime } from '../src/game/broadcastClock';
import { CHAT_INVITATIONS } from '../src/game/farmConversation';
test('broadcast clock displays elapsed hours, minutes and seconds',()=>{
  assert.equal(formatBroadcastTime(0),'00:00:00');
  assert.equal(formatBroadcastTime(3661.9),'01:01:01');
  assert.equal(formatBroadcastTime(360000),'100:00:00');
  assert.equal(new Set(CHAT_INVITATIONS).size,10);
});
