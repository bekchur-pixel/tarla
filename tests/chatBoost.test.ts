import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChatBoost, type ChatBoostState } from '../src/game/chatBoost';
import { farmSpeedMultiplier } from '../src/game/gifts';

test('conversation boosts stack to three times, reject rapid and repeated messages, and expire',()=>{
  const state:ChatBoostState={};
  assert.equal(applyChatBoost(state,'selam arkadaşlar',0),true);
  assert.equal(state.chatTimer,20);
  assert.equal(applyChatBoost(state,'bugün nasılsınız',2),false);
  assert.equal(applyChatBoost(state,'SELAM arkadaşlar!!!',5),false);
  for(let i=1;i<7;i++)assert.equal(applyChatBoost(state,'farklı sohbet '+i,i*5),true);
  assert.equal(state.chatStacks,5);
  assert.equal(farmSpeedMultiplier({roseStacks:0,likeStacks:0,...state}),3);
  assert.equal(farmSpeedMultiplier({roseStacks:0,likeStacks:0,...state,teaTimer:15}),10);
  state.chatTimer=0;
  assert.equal(farmSpeedMultiplier({roseStacks:0,likeStacks:0,...state}),1);
  assert.equal(applyChatBoost(state,'selam arkadaşlar',60),true);
  assert.equal(state.chatStacks,1);
  assert.equal(applyChatBoost(state,'👍',65),false);
});
