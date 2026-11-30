import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CombinedEngine } from '../src/game/CombinedEngine';
import { CombinedHud } from '../src/components/CombinedHud';
import type { StreamEventPayload } from '../src/types/game';

test('combined screen routes live and simulated actions to both modules without duplicate joins',()=>{
  const heard:StreamEventPayload[]=[],joined:string[]=[];
  const engine=Object.assign(Object.create(CombinedEngine.prototype),{
    farmers:[] as any[],joined:new Set(),elapsed:0,totalLikes:0,totalRoses:0,totalWheatHarvested:0,chickenEvent:{active:false},
    gamer:{handleStreamEvent(e:StreamEventPayload){heard.push(e);},announceFarmJoin(name:string){joined.push(name);}},
    spawnFarmer(username:string){let farmer=this.farmers.find((f:any)=>f.username===username);if(!farmer){farmer={username,ownerKey:username.toLowerCase(),score:0,roses:0,roseStacks:0,roseTimer:0,likeStacks:0,likes:0,x:0,z:0};this.farmers.push(farmer);}return farmer;},
    spawnPopup(){},spawnParticles(){},emitRoast(){},emitHudSnapshot(){},
  });
  const send=(patch:Partial<StreamEventPayload>)=>engine.handleStreamEvent({id:String(heard.length),username:'onur',source:'simulator',action:'chat_command',label:'katıl',detail:'katıl',timestamp:0,...patch});
  send({});send({});assert.equal(engine.farmers.length,1);assert.deepEqual(joined,['onur']);
  send({action:'like_wave',amount:20});assert.equal(engine.farmers[0].likes,20);
  send({action:'random_gift',giftName:'Çay'});assert.equal(engine.farmers[0].teaTimer,19.5);assert.equal(engine.roseAlert.kind,'tea');
  send({username:'elif',action:'follow_drop'});assert.equal(engine.farmers.length,2);
  send({username:'ali',action:'chat_heavy',giftJoin:true});assert.equal(engine.farmers.length,3);assert.equal(heard.length,5);
  send({username:'ali',action:'troll_army',giftName:'Rose'});assert.equal(engine.farmers.length,3);assert.equal(heard.length,6);
});

test('combined green screen only affects the character, never the field',()=>{
  let characterSettings:any;
  const engine=Object.assign(Object.create(CombinedEngine.prototype),{gamer:{updateSettings(settings:any){characterSettings=settings;}}});
  engine.updateSettings({greenScreen:true,autoPilot:true,tiktokVerticalFrame:true,muted:false,sfxVolume:60});
  assert.equal(engine.settings.greenScreen,false);assert.equal(characterSettings.greenScreen,true);
});

test('combined HUD has a single scrolling leaderboard without event announcements',()=>{
  const html=renderToStaticMarkup(createElement(CombinedHud,{
    farm:{farmerCount:12,totalWheatHarvested:500,ripeRatioPct:100,totalRoses:0,totalLikes:20,elapsedSeconds:0,
      leaderboard:Array.from({length:12},(_,i)=>({username:'farmer'+i,color:'#fff',score:100-i,roses:0,likes:0,speedMultiplier:1})),
      chicken:{phase:'waiting',seconds:45,winner:null},tractor:{phase:'waiting',seconds:90,lastHit:null},
      flock:{active:false,seconds:70,remaining:0,total:0,lastCatch:null}},
    gamer:{reaction:{id:'hello',text:'Merhaba Onur!',kind:'greeting',pitch:1},waiting:0,speaking:true},
  }));
  assert.doesNotMatch(html,/Merhaba Onur/);assert.doesNotMatch(html,/Altın Tavuk|Deli Traktör|Tavuk Kaçışı/);assert.match(html,/leaderboard-ticker/);
  assert.match(html,/@farmer9/);assert.doesNotMatch(html,/@farmer10/);assert.match(html,/Katıl yaz, tarlaya katıl/);
});
