import assert from 'node:assert/strict';
import test from 'node:test';
import { GamerReactions, spokenUsername, GAMER_JOKES, GAMER_STORIES, greetingKind, isWellbeingMessage } from '../src/game/gamerReactions';
import type { StreamEventPayload } from '../src/types/game';
const event=(patch:Partial<StreamEventPayload>={}):StreamEventPayload=>({id:'1',username:'onur_48',source:'tiktok',action:'follow_drop',label:'Takip',timestamp:0,...patch});
test('gift thanks and farm welcomes exhaust fifteen variations before repeating',()=>{
  const reactions=new GamerReactions(()=>0);
  const gifts=Array.from({length:15},(_,i)=>reactions.handle(event({id:'variety-'+i,action:'random_gift',giftName:'Gül'}),i)!.text);
  const welcomes=Array.from({length:15},()=>reactions.farmJoin('onur_48').text);
  assert.equal(new Set(gifts).size,15);
  assert.equal(new Set(welcomes).size,15);
  assert.notEqual(reactions.farmJoin('onur_48').text,welcomes[14]);
  assert.notEqual(reactions.handle(event({id:'refill-gift',action:'random_gift',giftName:'Gül'}),16)!.text,gifts[14]);
});
test('like thanks use all twelve lines before repeating and preserve the cooldown',()=>{
  const reactions=new GamerReactions(()=>0);
  const lines=Array.from({length:12},(_,i)=>reactions.handle(event({id:'like-'+i,username:'viewer'+i,action:'like_wave'}),i*26)!.text.replace('viewer'+i,'viewer'));
  assert.equal(new Set(lines).size,12);
  assert.equal(reactions.handle(event({id:'too-soon',action:'like_wave'}),287),null);
  assert.notEqual(reactions.handle(event({id:'refill',username:'newviewer',action:'like_wave'}),312)!.text.replace('newviewer','viewer'),lines[11]);
});
test('gamer thanks followers once and ignores duplicate gift envelopes',()=>{
  const reactions=new GamerReactions(()=>0);
  assert.match(reactions.handle(event(),0)!.text,/onur 48/);
  assert.equal(reactions.handle(event({id:'2'}),1),null);
  assert.equal(reactions.handle(event({id:'3',giftJoin:true,action:'chat_heavy'}),2),null);
  const gift=event({id:'4',action:'random_gift',giftName:'Çay'});
  assert.equal(reactions.handle(gift,3)?.kind,'gift');
  assert.equal(reactions.handle(gift,4),null);
  assert.equal(reactions.handle(event({id:'5',action:'troll_army',giftName:'Rose'}),5)?.kind,'gift');
});
test('likes are throttled and ordinary chat does not trigger speech',()=>{
  const reactions=new GamerReactions(()=>0);
  assert.equal(reactions.handle(event({action:'like_wave'}),0)?.kind,'likes');
  assert.equal(reactions.handle(event({id:'2',action:'like_wave'}),2),null);
  assert.equal(reactions.handle(event({id:'3',username:' @ONUR_48 ',action:'like_wave'}),26),null);
  assert.equal(reactions.handle(event({id:'other',username:'elif',action:'like_wave'}),27)?.kind,'likes');
  assert.equal(reactions.handle(event({id:'much-later',action:'like_wave'}),3600),null);
  assert.equal(reactions.handle(event({id:'4',action:'chat_command',label:'oyun güzel'}),27),null);
  assert.equal(reactions.handle(event({id:'5',source:'simulator',action:'chat_command',label:'Beğeni anonsu'}),28)?.kind,'likes');
  assert.match(reactions.likes().text,/beğeni/);
});
test('spoken names remove markup and are kept short',()=>{
  assert.equal(spokenUsername('@onur_48'), 'onur 48');
  assert.equal(spokenUsername('🎉'), 'Arkadaşım');
  assert.ok(spokenUsername('a'.repeat(100)).length<=32);
  assert.doesNotMatch(spokenUsername('<script>'),/[<>]/);
});

test('gamer reactions finish in order and reset cancels pending speech', async()=>{
  const { GamerEngine } = await import('../src/game/GamerEngine');
  const savedWindow = (globalThis as any).window;
  const savedSpeech = (globalThis as any).SpeechSynthesisUtterance;
  let nextId = 0;
  const timers = new Map<number,{callback:()=>void; delay:number}>();
  const played:any[]=[];
  const synth={getVoices:()=>[], speak:(line:any)=>{played.push(line);line.onstart?.();},cancel:()=>{}};
  (globalThis as any).window={speechSynthesis:synth,setTimeout:(callback:()=>void,delay:number)=>{const id=++nextId;timers.set(id,{callback,delay});return id;},clearTimeout:(id:number)=>timers.delete(id)};
  (globalThis as any).SpeechSynthesisUtterance=class { constructor(public text:string){} };
  try {
    const reactions=new GamerReactions(()=>0);
    const engine=Object.assign(Object.create(GamerEngine.prototype),{reactions,queue:[],active:null,disposed:false,age:0,settings:{muted:false,sfxVolume:60},callbacks:{onHudUpdate(){}}});
    const runSpeechTimer=()=>{const entry=[...timers].find(([,t])=>t.delay===220);assert.ok(entry);timers.delete(entry[0]);entry[1].callback();};
    engine.handleStreamEvent(event());
    engine.handleStreamEvent(event({id:'gift',action:'troll_army',giftName:'Rose'}));
    runSpeechTimer();
    assert.equal(played.length,1);assert.equal(engine.active.kind,'follow');assert.equal(engine.queue.length,1);
    played[0].onend();runSpeechTimer();
    assert.equal(played.length,2);assert.equal(engine.active.kind,'gift');assert.equal(engine.queue.length,0);assert.equal(engine.swaggerRemaining,10);assert.equal(engine.swaggerAge,0);
    played[1].onend();assert.equal(engine.active,null);
    engine.handleStreamEvent(event({id:'another',action:'random_gift',giftName:'Çay'}));
    engine.resetGame();assert.equal(engine.queue.length,0);assert.equal(engine.active,null);assert.equal(timers.size,0);assert.equal(engine.swaggerRemaining,0);
  } finally { (globalThis as any).window=savedWindow;(globalThis as any).SpeechSynthesisUtterance=savedSpeech; }
});

test('all jokes play before repeating and manual joke requests use the reaction queue',()=>{
  const reactions=new GamerReactions(()=>0);
  const lines=GAMER_JOKES.map(()=>reactions.chatter().text);
  assert.equal(new Set(lines).size,GAMER_JOKES.length);
  assert.notEqual(reactions.chatter().text,lines[lines.length-1]);
  const joke=reactions.handle(event({source:'simulator',action:'chat_command',label:'Espri yap'}),0);
  assert.equal(joke?.kind,'chatter');assert.ok(GAMER_JOKES.includes(joke!.text));
});

test('greetings accept Turkish variants, reply by name and throttle only the same viewer',()=>{
  for(const text of ['slm','SLM!','selam','merhaba','MERHABA','Selamın Aleyküm','selamün aleyküm','selamunaleykum','sa','iyi yayınlar','günaydın','iyi akşamlar']) assert.ok(greetingKind(text),text);
  for(const text of ['masal','selameti','tasarim','bir elma']) assert.equal(greetingKind(text),null,text);
  const reactions=new GamerReactions(()=>0);
  const hello=(id:string,username:string,text:string)=>event({id,username,action:'chat_command',detail:text});
  assert.match(reactions.handle(hello('a','onur','selamın aleyküm'),0)!.text,/Aleyküm selam onur/);
  assert.equal(reactions.handle(hello('b','onur','merhaba'),1),null);
  assert.equal(reactions.handle(hello('c','elif','slm'),1)?.kind,'greeting');
  assert.equal(reactions.handle(hello('d','onur','merhaba'),91)?.kind,'greeting');
  assert.equal(reactions.handle(event({id:'e',source:'simulator',action:'chat_command',label:'Hediye anonsu'}),92)?.kind,'support');
});

test('wellbeing replies continue greetings immediately, vary jokes and throttle repeat replies',()=>{
  for(const message of ['iyiyim siz','İYİYİM SEN?','iyiyim sen nasılsın','iyiyiz','iyi sen','nasılsın','naber']) {
    assert.equal(isWellbeingMessage(message),true,message);
  }
  assert.equal(isWellbeingMessage('iyi değilim'),false);
  assert.equal(isWellbeingMessage('oyun güzel'),false);
  const reactions=new GamerReactions(()=>0);
  const chat=(id:string,text:string,username='onur')=>event({id,username,action:'chat_command',label:text,detail:text});
  assert.equal(reactions.handle(chat('hello','selam'),0)?.kind,'greeting');
  const first=reactions.handle(chat('reply','iyiyim siz'),2);
  assert.match(first!.text,/Ben de iyiyim onur/);
  assert.equal(reactions.handle(chat('spam','iyiyim siz'),3),null);
  const other=reactions.handle(chat('other','nasılsın','elif'),4);
  assert.match(other!.text,/Ben de iyiyim elif/);
  assert.notEqual(first!.text.replace('onur',''),other!.text.replace('elif',''));
  assert.ok(reactions.handle(chat('later','iyiyim sen'),48));
});

test('cheeky gift requests vary and short stories can be requested without cutting the queue',()=>{
  const reactions=new GamerReactions(()=>0);
  const requests=Array.from({length:12},()=>reactions.support().text);
  assert.equal(new Set(requests).size,12);
  assert.notEqual(reactions.support().text,requests[11]);
  assert.ok(GAMER_STORIES.every(story=>GAMER_JOKES.includes(story)));
  const first=reactions.handle(event({id:'story1',source:'simulator',action:'chat_command',label:'Fıkra anlat'}),0);
  const second=reactions.handle(event({id:'story2',source:'simulator',action:'chat_command',label:'Fıkra anlat'}),1);
  assert.equal(first?.kind,'chatter');assert.ok(GAMER_STORIES.includes(first!.text));
  assert.notEqual(first?.text,second?.text);
});

test('gift swagger has varied fame jokes and the chatter pool teases Bekchur',async()=>{
  const reactions=new GamerReactions(()=>0);
  const first=reactions.handle(event({id:'fame1',action:'troll_army',giftName:'Gül'}),0);
  const second=reactions.handle(event({id:'fame2',action:'troll_army',giftName:'Gül'}),1);
  assert.match(first!.text,/Şöhret beni hiç değiştirmedi/);assert.notEqual(first!.text,second!.text);
  assert.ok(GAMER_JOKES.filter(line=>line.includes('Bekchur')).length>=15);
  const {createGamerModel}=await import('../src/game/gamerModel');
  const {disposeChickenObject}=await import('../src/game/chickenModels');
  const model=createGamerModel();
  assert.equal(model.sunglasses.visible,false);assert.equal(model.sunglasses.parent,model.head);
  assert.ok(model.sunglasses.children.length>=7);disposeChickenObject(model.root);
});

test('gifts and follows take priority over pending chatter without interrupting active speech',async()=>{
  const {GamerEngine}=await import('../src/game/GamerEngine');
  const current={id:'speaking',kind:'chatter',text:'ongoing',pitch:1};
  const engine=Object.assign(Object.create(GamerEngine.prototype),{active:current,queue:[],callbacks:{onHudUpdate(){}}});
  for(const [id,kind] of [['join','greeting'],['joke','chatter'],['gift1','gift'],['follow','follow'],['gift2','gift']])engine.enqueue({id,kind,text:id,pitch:1});
  assert.equal(engine.active,current);
  assert.deepEqual(engine.queue.map((item:any)=>item.id),['gift1','gift2','follow','join','joke']);
});
