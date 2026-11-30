import assert from 'node:assert/strict';
import test from 'node:test';
import {createLeaderPortrait} from '../src/game/leaderPortrait';
import { GamerEngine } from '../src/game/GamerEngine';

test('standalone character displays the connected host, combined mode preserves the farmer leader',()=>{
  const portraits:any[]=[];
  const engine=Object.assign(Object.create(GamerEngine.prototype),{room:{setLeader(value:any){portraits.push(value);}},farmMode:false,connected:false,broadcastSeconds:0});
  const status={state:'connected' as const,username:'bekchurjk',viewerCount:10,ownerAvatarUrl:'https://example.com/owner.jpg'};
  engine.setLiveStatus(status);
  assert.equal(portraits[0].avatarUrl,status.ownerAvatarUrl);assert.equal(portraits[0].role,'host');
  engine.farmMode=true;engine.setLiveStatus(status);assert.equal(portraits.length,1);
});
test('wall portrait follows the current leader, ignores stale avatar loads and has a fallback',()=>{
  const previousDocument=(globalThis as any).document,previousImage=(globalThis as any).Image;
  const labels:string[]=[],drawn:any[]=[],images:any[]=[];
  const ctx={fillRect(){},fillText(text:string){labels.push(text);},drawImage(image:any){drawn.push(image);}};
  (globalThis as any).document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
  (globalThis as any).Image=class {naturalWidth=200;naturalHeight=300;src='';onload?:()=>void;constructor(){images.push(this);}};
  try {
    const portrait=createLeaderPortrait();
    portrait.setLeader({username:'Onur',avatarUrl:'https://example.com/a.png',color:'#aabbcc'});
    portrait.setLeader({username:'Elif',avatarUrl:'https://example.com/b.png',color:'#ccbbaa'});
    images[0].onload();assert.equal(drawn.length,0);
    images[1].onload();assert.equal(drawn[0],images[1]);assert.equal(labels.at(-1),'@Elif');
    portrait.setLeader({username:'Elif',avatarUrl:'https://example.com/b.png',color:'#ccbbaa'});assert.equal(images.length,2);
    portrait.setLeader({username:'Mert',color:'#fff'});assert.ok(labels.includes('M'));assert.equal(labels.at(-1),'@Mert');
    portrait.setLeader();assert.equal(labels.at(-1),'Lider bekleniyor');
    portrait.setLeader({username:'Last',avatarUrl:'https://example.com/c.png',color:'#fff'});
    portrait.dispose();images[2].onload();assert.equal(drawn.length,1);
  } finally {(globalThis as any).document=previousDocument;(globalThis as any).Image=previousImage;}
});
