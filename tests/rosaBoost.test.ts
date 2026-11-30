import test from 'node:test';
import assert from 'node:assert/strict';
import { isRosaGift,isRoseGift,farmSpeedMultiplier } from '../src/game/gifts';
import { HarvestEngine } from '../src/game/HarvestEngine';
test('Gül is three times, Rosa is six times, and a later rose cannot lower Rosa',()=>{
  assert.equal(isRosaGift({giftName:'Rosa'}),true);assert.equal(isRoseGift({giftName:'Rosa',giftId:5655}),false);
  assert.equal(isRosaGift({giftName:'Rose'}),false);assert.equal(isRoseGift({giftName:'Gül'}),true);
  const farmer={username:'onur',ownerKey:'onur',x:0,z:0,roses:0,roseStacks:0,roseTimer:0,likeStacks:0,score:0,roseBoostTimer:0,rosaTimer:0};
  const engine=Object.assign(Object.create(HarvestEngine.prototype),{farmers:[farmer],chickenEvent:{active:false},elapsed:0,totalRoses:0,totalWheatHarvested:0,spawnFarmer(){return farmer;},spawnPopup(){},spawnParticles(){},emitRoast(){},emitHudSnapshot(){}});
  const gift=(giftName:string)=>engine.handleStreamEvent({id:giftName,username:'onur',source:'simulator',action:'random_gift',label:giftName,giftName,amount:1,timestamp:0});
  gift('Gül');assert.equal(farmer.roseBoostTimer,19.5);assert.equal(farmSpeedMultiplier(farmer),3);
  gift('Rosa');assert.equal(farmer.rosaTimer,19.5);assert.equal(farmSpeedMultiplier(farmer),6);
  gift('Gül');assert.equal(farmSpeedMultiplier(farmer),6);
  farmer.rosaTimer=0;assert.equal(farmSpeedMultiplier(farmer),3);
});

test('five-rose combo awards all five gifts but refreshes one three-times boost', () => {
  const farmer = {username:'viewer',ownerKey:'viewer',x:0,z:0,roses:0,roseStacks:0,roseTimer:0,likeStacks:0,score:0,roseBoostTimer:0};
  const engine=Object.assign(Object.create(HarvestEngine.prototype),{farmers:[farmer],chickenEvent:{active:false},elapsed:0,totalRoses:0,totalWheatHarvested:0,spawnFarmer(){return farmer;},spawnPopup(){},spawnParticles(){},emitRoast(){},emitHudSnapshot(){}});
  const event = {id:'combo',username:'viewer',source:'tiktok' as const,action:'random_gift' as const,label:'Rose x5',giftName:'Rose',amount:5,timestamp:0};
  engine.handleStreamEvent(event);
  assert.equal(farmer.roses,5); assert.equal(farmer.score,60);
  assert.equal(farmer.roseBoostTimer,19.5); assert.equal(farmer.roseTimer,19.5);
  assert.equal(farmSpeedMultiplier(farmer),3);
  farmer.roseBoostTimer=4; farmer.roseTimer=4;
  engine.handleStreamEvent({...event,id:'next',amount:1});
  assert.equal(farmer.roseBoostTimer,19.5); assert.equal(farmer.score,72);
});
