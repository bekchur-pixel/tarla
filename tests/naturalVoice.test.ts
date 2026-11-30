import test from 'node:test';
import assert from 'node:assert/strict';
import {NaturalVoiceService,NATURAL_FEMALE_VOICE} from '../src/server/naturalVoice';
import {NaturalVoicePlayer} from '../src/game/naturalVoicePlayer';
test('female speech keeps all audio, maps word timings and caches repeated phrases',async()=>{
  let calls=0;
  const service=new NaturalVoiceService(async function*(text){calls++;yield Buffer.from('audio');yield {part:'Merhaba',start:50,end:300};yield {part:'Onur',start:400,end:600};});
  const result=await service.generate('Merhaba Onur');
  assert.equal(result.voice,NATURAL_FEMALE_VOICE);assert.equal(Buffer.from(result.audio,'base64').toString(),'audio');
  assert.deepEqual(result.words.map(word=>word.charIndex),[0,8]);
  await service.generate('Merhaba Onur');assert.equal(calls,1);
  await assert.rejects(()=>service.generate(''));await assert.rejects(()=>service.generate('x'.repeat(1001)));
});
class FakeAudio {
  src='';volume=1;paused=true;currentTime=0;
  onplaying:((...args:any[])=>void)|null=null;onended:((...args:any[])=>void)|null=null;onerror:((...args:any[])=>void)|null=null;
  async play(){this.paused=false;this.onplaying?.();}pause(){this.paused=true;}load(){}removeAttribute(){this.src='';}
}
const result={voice:NATURAL_FEMALE_VOICE,audio:Buffer.from('audio').toString('base64'),words:[{charIndex:0,start:50,end:300},{charIndex:8,start:400,end:600}]};
test('audio playback advances only after ending and cancellation prevents late speech',async()=>{
  const audios:FakeAudio[]=[];let started=0,ended=0;const words:number[]=[];
  const fetcher=(async()=>new Response(JSON.stringify(result),{status:200})) as typeof fetch;
  const player=new NaturalVoicePlayer(fetcher,()=>{const audio=new FakeAudio();audios.push(audio);return audio as unknown as HTMLAudioElement;});
  const callbacks={onStart(){started++;},onEnd(){ended++;},onError(message:string){assert.fail(message);},onWord(index:number){words.push(index);}};
  await player.speak('Merhaba Onur',0.6,callbacks);
  assert.equal(started,1);assert.equal(ended,0);assert.equal(audios[0].volume,0.6);
  audios[0].currentTime=0.45;player.tick();player.tick();assert.deepEqual(words,[0,8]);
  audios[0].onended?.();assert.equal(ended,1);assert.equal(audios[0].paused,true);
  await player.speak('Merhaba Onur',0.8,callbacks);player.stop();
  assert.equal(audios[1].paused,true);assert.equal(audios[1].onended,null);
  let resolve!:(value:Response)=>void;
  const pending=new NaturalVoicePlayer((()=>new Promise<Response>(yes=>{resolve=yes;})) as typeof fetch,()=>{throw Error('cancelled audio must never start');});
  const job=pending.speak('Merhaba',0.8,callbacks);pending.stop();resolve(new Response(JSON.stringify(result)));await job;
  assert.equal(started,2);assert.equal(ended,1);
});
test('voice service errors are visible and never fall back to a male voice',async()=>{
  let failed='';let created=false;
  const player=new NaturalVoicePlayer((async()=>new Response(JSON.stringify({error:'Ses servisi meşgul'}),{status:503})) as typeof fetch,()=>{created=true;return new FakeAudio() as unknown as HTMLAudioElement;});
  await player.speak('Merhaba',1,{onStart(){assert.fail();},onEnd(){assert.fail();},onWord(){},onError(message){failed=message;}});
  assert.equal(created,false);assert.equal(failed,'Ses servisi meşgul');
});
