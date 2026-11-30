import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceEnvelope, microphone } from '../src/game/microphone';
import { GamerEngine } from '../src/game/GamerEngine';
test('microphone mouth opens for sound, ignores quiet noise and closes after speech',()=>{
  const voice=new VoiceEnvelope();
  assert.deepEqual(voice.update(new Float32Array(1024),1000),{level:0,talking:false});
  const quiet=new Float32Array(1024).fill(0.002);
  assert.equal(voice.update(quiet,1100).talking,false);
  const softVoice=new VoiceEnvelope();
  const soft=softVoice.update(new Float32Array(1024).fill(0.008),1100);
  assert.equal(soft.talking,true);assert.ok(soft.level>0.2);
  const speech=new Float32Array(1024).fill(0.08);
  assert.ok(voice.update(speech,1200).level>0);
  assert.equal(voice.update(quiet,1600).talking,true);
  for(let i=0;i<40;i++)voice.update(quiet,2000+i*16);
  assert.equal(voice.talking,false);assert.equal(voice.level,0);
  const sensitive=new VoiceEnvelope(),lessSensitive=new VoiceEnvelope();
  assert.equal(sensitive.update(new Float32Array(16).fill(0.015),1000,100).talking,true);
  assert.equal(lessSensitive.update(new Float32Array(16).fill(0.015),1000,0).talking,false);
});
test('microphone stop releases tracks and audio context, and speech queue waits for the user',()=>{
  const mic=microphone as any;
  const savedCancel=globalThis.cancelAnimationFrame,savedWindow=(globalThis as any).window;
  let stopped=0,closed=0,disconnected=0;
  globalThis.cancelAnimationFrame=()=>{};
  mic.stream={getTracks:()=>[{onended:()=>{},stop(){stopped++;}}]};
  mic.source={disconnect(){disconnected++;}};mic.context={close(){closed++;return Promise.resolve();}};
  mic.snapshot={...mic.getSnapshot(),enabled:true,talking:true,level:0.6};
  const reaction={id:'queued',text:'Sırada bekliyor',kind:'chatter',pitch:1};
  const engine=Object.assign(Object.create(GamerEngine.prototype),{active:null,disposed:false,queue:[reaction]});
  try {
    (engine as any).next();assert.equal(engine.queue.length,1);assert.equal(engine.active,null);
    microphone.stop();assert.equal(stopped,1);assert.equal(disconnected,1);assert.equal(closed,1);
    assert.equal(microphone.getSnapshot().enabled,false);assert.equal(microphone.getSnapshot().talking,false);assert.equal(microphone.getSnapshot().level,0);
  }finally{globalThis.cancelAnimationFrame=savedCancel;(globalThis as any).window=savedWindow;}
});
test('enabled microphone cancels speech even in silence and never builds a speech backlog',()=>{
  const originalWindow=(globalThis as any).window,mic=microphone as any,snapshot=mic.snapshot;
  let cancelled=0;
  (globalThis as any).window={clearTimeout(){},speechSynthesis:{cancel(){cancelled++;}}};
  const engine=Object.assign(Object.create(GamerEngine.prototype),{speech:{},speaking:true,active:{id:'active'},queue:[],callbacks:{onHudUpdate(){}}});
  try {
    mic.snapshot={...snapshot,enabled:true,talking:false};
    engine.updateMicrophone();engine.updateMicrophone();assert.equal(cancelled,1);assert.equal(engine.speaking,false);
    engine.enqueue({id:'ignored',text:'Okunmayacak',kind:'chatter',pitch:1});
    assert.equal(engine.queue.length,0);assert.equal(engine.active,null);
    mic.snapshot={...snapshot,enabled:true,talking:false};engine.updateMicrophone();engine.updateMicrophone();
    assert.equal(engine.speaking,false);
    mic.snapshot={...snapshot,enabled:false,talking:false};engine.updateMicrophone();assert.equal(engine.active,null);
  }finally{(globalThis as any).window=originalWindow;mic.snapshot=snapshot;}
});
