import assert from 'node:assert/strict';
import test from 'node:test';
import { isTeaGift, farmSpeedMultiplier } from '../src/game/gifts';
import { HarvestEngine } from '../src/game/HarvestEngine';
test('tea names match without mistaking other gifts for tea', () => {
  for (const giftName of ['Çay','çay','Tea','Turkish Tea','Tea 🍵']) assert.equal(isTeaGift({giftName}),true);
  for (const giftName of ['Rose','Team','TeaPot','']) assert.equal(isTeaGift({giftName}),false);
});
test('tea overrides stacked boosts at ten times speed and expires back to normal boosts', () => {
  assert.equal(farmSpeedMultiplier({roseStacks:0,likeStacks:0,teaTimer:15}),10);
  assert.equal(farmSpeedMultiplier({roseStacks:100,likeStacks:100,teaTimer:1}),10);
  assert.equal(farmSpeedMultiplier({roseStacks:0,likeStacks:0,teaTimer:0}),1);
  assert.equal(farmSpeedMultiplier({roseStacks:2,likeStacks:0,teaTimer:0}),1.6);
});
test('tea gift applies a 19.5-second boost and publishes a tea thank-you', () => {
  const farmer = {username:'onur', ownerKey:'onur', x:0,z:0,roses:0,roseStacks:0,roseTimer:0,teaTimer:0,likeStacks:0,score:0};
  const engine = Object.assign(Object.create(HarvestEngine.prototype), {
    farmers:[farmer], elapsed:0, chickenEvent:{active:false},totalRoses:0,totalWheatHarvested:0,
    spawnFarmer(){return farmer;}, spawnPopup(){},spawnParticles(){},emitRoast(){},emitHudSnapshot(){},
  });
  engine.handleStreamEvent({id:'tea1',username:'onur',source:'simulator',action:'random_gift',label:'Çay',giftName:'Çay',amount:1,timestamp:0});
  assert.equal(engine.roseAlert.kind,'tea'); assert.equal(engine.roseAlert.username,'onur');
  assert.equal(farmer.teaTimer,19.5); assert.equal(farmSpeedMultiplier(farmer),10);
});
