import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceDictation } from '../src/game/voiceDictation';
test('voice dictation previews speech and only reads finalized text after microphone recognition ends',()=>{
  const savedWindow=(globalThis as any).window,savedCancel=globalThis.cancelAnimationFrame;
  let instance:any;
  class Recognition {
    lang='';continuous=true;interimResults=false;maxAlternatives=0;
    onresult:any;onerror:any;onend:any;constructor(){instance=this;}
    start(){}stop(){this.onend?.();}abort(){}
  }
  (globalThis as any).window={webkitSpeechRecognition:Recognition};globalThis.cancelAnimationFrame=()=>{};
  const voice=new VoiceDictation(),read:string[]=[];
  try {
    voice.start(text=>{assert.equal(voice.getSnapshot().listening,false);read.push(text);});
    assert.equal(instance.lang,'tr-TR');assert.equal(instance.continuous,false);
    instance.onresult({results:[{isFinal:false,0:{transcript:'merha'}}]});
    assert.equal(voice.getSnapshot().text,'merha');assert.equal(read.length,0);
    instance.onresult({results:[{isFinal:true,0:{transcript:'Merhaba arkadaşlar'}}]});
    assert.equal(read.length,0);voice.finish();assert.deepEqual(read,['Merhaba arkadaşlar']);
    voice.start(text=>read.push(text));const lateResult=instance.onresult;
    voice.cancel();assert.equal(instance.onend,null);assert.equal(read.length,1);
    lateResult({results:[{isFinal:true,0:{transcript:'geç gelen mesaj'}}]});assert.equal(voice.getSnapshot().text,'');
    // Detached browser events cannot submit cancelled speech.
    assert.equal(voice.getSnapshot().listening,false);
    voice.start(text=>read.push(text));instance.onerror({error:'network'});voice.finish();
    assert.equal(read.length,1);assert.match(voice.getSnapshot().error,/İnternet/);
  }finally{voice.cancel();(globalThis as any).window=savedWindow;globalThis.cancelAnimationFrame=savedCancel;}
});
test('continuous dictation waits for a pause, waits for playback completion and listens again until cancelled',()=>{
  const savedWindow=(globalThis as any).window,savedCancel=globalThis.cancelAnimationFrame,savedTimer=globalThis.setTimeout,savedClear=globalThis.clearTimeout;
  const timers=new Map<number,{fn:()=>void;delay:number}>();let nextId=0,instance:any,starts=0;
  class Recognition {
    lang='';continuous=false;interimResults=false;maxAlternatives=0;onresult:any;onerror:any;onend:any;
    constructor(){instance=this;}start(){starts++;}stop(){this.onend?.();}abort(){}
  }
  (globalThis as any).window={SpeechRecognition:Recognition};globalThis.cancelAnimationFrame=()=>{};
  globalThis.setTimeout=((fn:any,delay:number)=>{timers.set(++nextId,{fn,delay});return nextId;}) as any;
  globalThis.clearTimeout=((id:number)=>{timers.delete(id);}) as any;
  const voice=new VoiceDictation(),read:string[]=[];
  const run=(delay:number)=>{const timer=[...timers].find(([,value])=>value.delay===delay);assert.ok(timer);timers.delete(timer[0]);timer[1].fn();};
  try {
    voice.start(text=>read.push(text),true);assert.equal(instance.continuous,true);
    instance.onresult({results:[{isFinal:true,0:{transcript:'Birinci cümle'}}]});
    assert.equal(read.length,0);run(1400);assert.deepEqual(read,['Birinci cümle']);
    assert.equal(voice.getSnapshot().listening,false);assert.equal(voice.getSnapshot().waiting,true);assert.equal(starts,1);
    assert.equal(voice.allowsPlayback('Başka bir anons'),false);assert.equal(voice.allowsPlayback('Birinci cümle'),true);
    voice.playbackFinished('Başka bir anons');assert.equal(timers.size,0);
    voice.playbackFinished('Birinci cümle');run(800);assert.equal(starts,2);assert.equal(voice.getSnapshot().listening,true);
    instance.onerror({error:'no-speech'});instance.onend();run(1000);assert.equal(starts,3);
    voice.cancel();assert.equal(timers.size,0);assert.equal(voice.getSnapshot().active,false);
  }finally{voice.cancel();(globalThis as any).window=savedWindow;globalThis.cancelAnimationFrame=savedCancel;globalThis.setTimeout=savedTimer;globalThis.clearTimeout=savedClear;}
});
