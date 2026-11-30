import test from 'node:test';
import assert from 'node:assert/strict';
import { YouTubeLive, youtubeVideoId, youtubeChatEvent } from '../src/server/youtubeLive';
import { HarvestEngine } from '../src/game/HarvestEngine';
import { GamerReactions } from '../src/game/gamerReactions';
import type { StreamEventPayload } from '../src/types/game';
const id='abcdefghijk';
const message=(id:string,text='katıl',channel='UCviewer12345678')=>({id,snippet:{type:'textMessageEvent',publishedAt:'2026-11-27T12:00:00Z',textMessageDetails:{messageText:text}},authorDetails:{channelId:channel,displayName:'Onur',profileImageUrl:'https://yt3.ggpht.com/avatar'}});
test('YouTube accepts video links, separates channels and maps only viewer messages',()=>{
  for(const url of [id,'https://youtu.be/'+id,'https://www.youtube.com/watch?v='+id,'https://youtube.com/live/'+id+'?si=foo'])assert.equal(youtubeVideoId(url),id);
  for(const url of ['https://evil.com/watch?v='+id,'https://youtube.com/@channel/live','invalid'])assert.equal(youtubeVideoId(url),null);
  assert.equal(youtubeChatEvent(message('one'))?.detail,'katıl');
  assert.notEqual(youtubeChatEvent(message('one'))?.username,youtubeChatEvent(message('two','selam','UCother87654321'))?.username);
  assert.equal(youtubeChatEvent({...message('deleted'),snippet:{type:'messageDeletedEvent'}}),null);
  assert.equal(youtubeChatEvent({...message('paid'),snippet:{type:'superChatEvent',superChatDetails:{userComment:'selam'}}})?.giftName,'Super Chat');
});
test('connector primes history and likes, honors poll interval, deduplicates and stops after disconnect',async()=>{
  const originalTimer=globalThis.setTimeout,originalClear=globalThis.clearTimeout,originalNow=Date.now;
  let scheduled:(()=>Promise<void>)|undefined,delay=0,now=100000,videoCalls=0,chatCalls=0;
  const emitted:StreamEventPayload[]=[],requests:URL[]=[];
  globalThis.setTimeout=((fn:any,ms:number)=>{scheduled=fn;delay=ms;return 123;}) as any;
  globalThis.clearTimeout=(()=>{scheduled=undefined;}) as any;
  Date.now=()=>now;
  const connector=new YouTubeLive(event=>emitted.push(event),()=>{},(async(url:URL)=>{
    requests.push(url);
    if(url.pathname.endsWith('/videos'))return Response.json({items:[{snippet:{channelTitle:'Test',title:'Tarla'},statistics:{likeCount:String(++videoCalls===1?10:15)},liveStreamingDetails:{activeLiveChatId:'chat',concurrentViewers:'7'}}]});
    chatCalls++;
    return Response.json({items:chatCalls===1?[message('old')]:[message('old'),message('new','merhaba')],pollingIntervalMillis:18000,nextPageToken:'page'+chatCalls});
  }) as any);
  try {
    await connector.connect(id,'test-key',true,15);
    assert.equal(connector.status.state,'connected');assert.equal(emitted.length,0);assert.equal(delay,18000);
    now+=61000;await scheduled!();
    assert.equal(emitted.filter(e=>e.action==='chat_command').length,1);
    assert.equal(emitted.find(e=>e.community)?.amount,5);
    assert.equal(requests[2].searchParams.get('pageToken'),'page1');
    await scheduled!();assert.equal(emitted.length,2);
    connector.disconnect();assert.equal(scheduled,undefined);assert.equal(connector.status.state,'disconnected');
  } finally {connector.disconnect();globalThis.setTimeout=originalTimer;globalThis.clearTimeout=originalClear;Date.now=originalNow;}
});
test('community likes boost actual farmers without creating or thanking a fictitious viewer',()=>{
  const farmers=[{username:'a',likeStacks:0,likeTimer:0},{username:'b',likeStacks:0,likeTimer:0}];
  const engine=Object.assign(Object.create(HarvestEngine.prototype),{farmers,totalLikes:0,elapsed:0,findFarmer(){return undefined;},emitHudSnapshot(){}});
  const event:StreamEventPayload={id:'community',source:'youtube',community:true,username:'YouTube yayını',action:'like_wave',label:'Beğeni',amount:5,timestamp:0};
  engine.handleStreamEvent(event);
  assert.equal(engine.farmers.length,2);assert.equal(engine.totalLikes,5);
  for(const f of farmers){assert.equal(f.likeTimer,9);assert.ok(f.likeStacks>0);}
  assert.equal(new GamerReactions().handle(event,0),null);
});
test('YouTube API errors are actionable and never leak API keys',async()=>{
  const connector=new YouTubeLive(()=>{},()=>{},(async()=>Response.json({error:{errors:[{reason:'quotaExceeded'}]}},{status:403})) as any);
  await assert.rejects(connector.connect(id,'very-secret-key'),/kotası/);
  assert.equal(connector.status.state,'error');assert.doesNotMatch(JSON.stringify(connector.status),/very-secret-key/);
  connector.disconnect();
});
