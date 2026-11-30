import { NaturalVoicePlayer } from './naturalVoicePlayer';
import { attachGamingChair } from './gamingChair';
import { chooseCharacterVoice } from './characterVoice';
import { attachRealisticAvatar } from './realisticAvatar';
import { createStreamerModel, fitStreamerCamera } from './streamerModel';
import * as THREE from 'three';
import { createGamerModel } from './gamerModel';
import { GamerReactions, type GamerReaction } from './gamerReactions';
import { disposeChickenObject } from './chickenModels';
import { soundEngine } from './soundEngine';
import { fitGamerCamera } from './gamerFraming';
import { createGamerRoom } from './gamerRoom';
import type { PortraitLeader } from './leaderPortrait';
import { FarmCommentary, type FarmAction } from './farmCommentary';
import { CHAT_INVITATIONS } from './farmConversation';
import { microphone } from './microphone';
import { characterSpeechBlocked, voiceDictation } from './voiceDictation';
import type { GameSettings, StreamEventPayload, TikTokConnectionStatus } from '../types/game';

export interface GamerSnapshot { reaction: GamerReaction | null; waiting: number; speaking: boolean }
export class GamerEngine {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40,1,0.1,100);
  private renderer?: THREE.WebGLRenderer;
  private model: ReturnType<typeof createGamerModel>;
  private avatar?: ReturnType<typeof attachRealisticAvatar>;
  private gamingChair?: ReturnType<typeof attachGamingChair>;
  private room?: ReturnType<typeof createGamerRoom>;
  private reactions = new GamerReactions();
  private farmCommentary = new FarmCommentary();
  private farmMode = false;
  private farmChatterTurn = 0;
  private queue: GamerReaction[] = [];
  private active: GamerReaction | null = null;
  private speaking = false;
  private microphoneTalking=false;
  private settings?: GameSettings;
  private connected = false;
  private youtubeMode=false;
  private broadcastStartedAt:number|undefined;
  private broadcastSeconds=0;
  private disposed = false;
  private frame = 0;
  private lastTime = 0;
  private age = 0;
  private nextLikes = 45;
  private supportTurn = 0;
  private nextChatter = 5;
  private swaggerRemaining = 0;
  private swaggerAge = 0;
  private nextFootSwing = 7;
  private footSwingAge = -1;
  private reactionAge = 0;
  private nextAntic = 12;
  private antic = -1;
  private anticAge = 0;
  private previousAntic = -1;
  private speech?: SpeechSynthesisUtterance;
  private naturalVoice?:NaturalVoicePlayer;
  private endTimer?: number;
  private speechTimer?: number;
  private observer: ResizeObserver;
  constructor(private container: HTMLElement, private callbacks: { onHudUpdate: (hud:GamerSnapshot)=>void; onWebGlError:(message:string)=>void }, private variant: 'classic' | 'v2' = 'classic') {
    this.model = variant === 'v2' ? createStreamerModel() : createGamerModel();
    if(variant==='v2')this.naturalVoice=new NaturalVoicePlayer();
    this.observer = new ResizeObserver(this.resize);
    try {
      this.renderer = new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.container.appendChild(this.renderer.domElement);
      this.scene.add(new THREE.HemisphereLight(0xe0e7ff,0x322747,2.6));
      const key=new THREE.DirectionalLight(0xffe5cf,3.5); key.position.set(3,7,7); this.scene.add(key);
      const rim=new THREE.PointLight(0x818cf8,18,15); rim.position.set(-3,4,-2); this.scene.add(rim);
      this.scene.add(this.model.root);
      if(variant==='v2') {
        this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure=0.95;
        this.avatar=attachRealisticAvatar(this.model,this.callbacks.onWebGlError);
        this.gamingChair=attachGamingChair(this.model.root,this.callbacks.onWebGlError);
      }
      this.room=createGamerRoom();this.scene.add(this.room);
      this.camera.position.set(6.3,4.8,9.5); this.camera.lookAt(0,2,0.8);
      this.observer.observe(container);
      window.addEventListener('resize',this.resize);
      window.addEventListener('pointerdown',this.unlock);
      window.addEventListener('keydown',this.unlock);
      this.resize(); this.emit(); this.frame=requestAnimationFrame(this.tick);
    } catch(error) { this.callbacks.onWebGlError(error instanceof Error?error.message:'Karakter görüntüsü açılamadı.'); }
  }
  private unlock = () => { soundEngine.unlock(); };
  public resize = () => {
    if(!this.renderer) return;
    const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);
    if(this.variant==='v2')fitStreamerCamera(this.camera,w/h);else fitGamerCamera(this.camera,w/h);
    this.renderer.setSize(w,h);
  };
  public updateSettings(settings:GameSettings):void {
    this.settings={...settings}; soundEngine.muted=settings.muted; soundEngine.setSfxVolume(settings.sfxVolume/100);
    this.scene.background=settings.gamerBackgroundVideo ? null : new THREE.Color(settings.greenScreen?0x00ff00:0x101023);
    if(this.room)this.room.visible=!settings.greenScreen && !settings.gamerBackgroundVideo && settings.gamerRoom!==false;
    this.room?.setWideLayout(settings.combinedLayout==='wide',this.farmMode,!(this.farmMode&&this.variant==='v2'));
    this.renderer?.setClearColor(0x000000,settings.gamerBackgroundVideo?0:1);
    if(settings.muted || settings.sfxVolume===0) {
      if(this.naturalVoice&&this.active){const current=this.active;this.naturalVoice.stop();this.finish(current);}
      if(this.speech && 'speechSynthesis' in window) { this.speech.onend=null; this.speech.onerror=null; window.speechSynthesis.cancel(); this.speech=undefined;
        if(this.active) { const current=this.active; this.finish(current); }
      }
      this.speaking=false;
    } else {if(this.speech)this.speech.volume=settings.sfxVolume/100;this.naturalVoice?.setVolume(settings.sfxVolume/100);}
  }
  public setLiveStatus(status:TikTokConnectionStatus):void {
    if(!this.farmMode)this.room?.setLeader({username:status.username,avatarUrl:status.ownerAvatarUrl,color:'#7c3aed',role:'host'});
    this.youtubeMode=status.platform==='youtube';
    const connected=status.state==='connected';
    if(connected&&!this.connected)this.broadcastStartedAt=Date.now()-this.broadcastSeconds*1000;
    if(!connected&&this.connected&&this.broadcastStartedAt!==undefined)this.broadcastSeconds=(Date.now()-this.broadcastStartedAt)/1000;
    this.connected=connected;
  }
  public setFarmLeader(leader?:PortraitLeader):void {this.room?.setLeader(leader);}
  public handleStreamEvent(event:StreamEventPayload):void {
    if(event.source==='simulator' && event.action==='chat_command' && event.label==='Komik hareket') {this.startAntic();return;}
    const reaction=this.reactions.handle(event,this.age); if(reaction) this.enqueue(reaction);
  }
  public announceFarmJoin(username:string):void {
    this.enqueue(this.reactions.farmJoin(username));
  }
  public enableFarmCommentary():void { this.farmMode=true;this.room?.setWideLayout(this.settings?.combinedLayout==='wide',true,this.variant!=='v2'); }
  public announceFarmAction(action:FarmAction):void {
    this.enqueue({id:'farm-action-'+action+'-'+this.age,text:this.farmCommentary.next(action),kind:'greeting',pitch:1.12});
  }
  private startAntic():void {
    const choice=Math.floor(Math.random()*4);
    this.antic=choice===this.previousAntic?(choice+1)%4:choice;
    this.previousAntic=this.antic;this.anticAge=0;this.nextAntic=16+Math.random()*18;
  }
  private enqueue(reaction:GamerReaction):void {
    if(!voiceDictation.allowsPlayback(reaction.text))return;
    if(characterSpeechBlocked()){if(reaction.kind==='gift'){this.swaggerRemaining=10;this.swaggerAge=0;}return;}
    // Keep real-time reactions useful during busy broadcasts, without building minutes of backlog.
    if(this.queue.length>=12) { const index=this.queue.findIndex(r=>r.kind!=='gift' && r.kind!=='follow'); this.queue.splice(index<0?0:index,1); }
    const priority=(item:GamerReaction)=>item.kind==='gift'?3:item.kind==='follow'?2:item.kind==='greeting'?1:0;
    const insert=this.queue.findIndex(item=>priority(item)<priority(reaction));
    if(insert<0)this.queue.push(reaction);else this.queue.splice(insert,0,reaction);
    this.next(); this.emit();
  }
  private next():void {
    if(this.active || this.disposed || characterSpeechBlocked()) return;
    const reaction=this.queue.shift(); if(!reaction) return;
    this.active=reaction; this.reactionAge=0; this.emit();
    if(reaction.kind==='gift') {this.swaggerRemaining=10;this.swaggerAge=0;}
    if(!this.settings?.muted && (this.settings?.sfxVolume??60)>0) {
      if(reaction.kind==='gift') soundEngine.playBonk(); else if(reaction.kind==='follow' || reaction.kind==='greeting' || reaction.kind==='likes') soundEngine.playCoin();
    }
    const duration=Math.min(11000,Math.max(4500,reaction.text.length*70));
    this.endTimer=window.setTimeout(()=>this.finish(reaction),duration);
    this.speechTimer=window.setTimeout(()=>{
      if(this.disposed || this.active!==reaction || this.settings?.muted || this.settings?.sfxVolume===0) return;
      if(characterSpeechBlocked()){window.clearTimeout(this.endTimer);this.active=null;this.emit();return;}
      if(this.variant==='v2'&&this.naturalVoice) {
        window.clearTimeout(this.endTimer);
        void this.naturalVoice.speak(reaction.text,(this.settings?.sfxVolume??60)/100,{
          onStart:()=>{if(this.active!==reaction||characterSpeechBlocked()){this.naturalVoice?.stop();return;}this.speaking=true;this.avatar?.startSpeech(reaction.text,reaction.kind,this.age,0.97);this.emit();},
          onWord:(index,late)=>{if(this.active===reaction)this.avatar?.speechBoundary(index,this.age-late);},
          onEnd:()=>this.finish(reaction),
          onError:()=>this.finish(reaction),
        });
        return;
      }
      if(!('speechSynthesis' in window))return;
      const line=new SpeechSynthesisUtterance(reaction.text); line.lang='tr-TR';
      line.voice=chooseCharacterVoice(window.speechSynthesis.getVoices(),this.variant==='v2',this.settings?.gamerVoiceURI)??null;
      line.pitch=this.variant==='v2'?1:reaction.pitch; line.rate=reaction.kind==='gift'?1.08:1; line.volume=(this.settings?.sfxVolume??60)/100;
      line.onstart=()=>{if(this.active===reaction) {
        // Once speech starts, its completion event controls the queue, not the subtitle estimate.
        window.clearTimeout(this.endTimer);
        this.speaking=!this.microphoneTalking;
        this.avatar?.startSpeech(reaction.text,reaction.kind,this.age,line.rate);this.emit();
      }};
      line.onboundary=event=>{if(this.active===reaction)this.avatar?.speechBoundary(event.charIndex,this.age);};
      line.onend=line.onerror=()=>this.finish(reaction);
      this.speech=line; window.speechSynthesis.speak(line);
    },220);
  }
  private finish(reaction:GamerReaction):void {
    if(this.active!==reaction) return;
    window.clearTimeout(this.endTimer); window.clearTimeout(this.speechTimer);
    if(this.speech) {this.speech.onend=null;this.speech.onerror=null; if('speechSynthesis' in window) window.speechSynthesis.cancel();this.speech=undefined;}
    this.naturalVoice?.stop();
    this.avatar?.stopSpeech();
    this.active=null;this.speaking=false;this.nextChatter=6+Math.random()*8;voiceDictation.playbackFinished(reaction.text);this.next();this.emit();
  }
  private emit():void {this.callbacks.onHudUpdate({reaction:this.active,waiting:this.queue.length,speaking:this.speaking});}
  public resetGame():void {
    voiceDictation.cancel();
    window.clearTimeout(this.endTimer);window.clearTimeout(this.speechTimer);
    if(this.speech && 'speechSynthesis' in window) {this.speech.onend=null;this.speech.onerror=null;window.speechSynthesis.cancel();}
    this.naturalVoice?.stop();
    this.avatar?.stopSpeech();
    this.speech=undefined;this.active=null;this.queue=[];this.speaking=false;this.reactions=new GamerReactions();this.nextLikes=45;this.supportTurn=0;this.nextChatter=5;this.swaggerRemaining=0;this.swaggerAge=0;this.emit();
  }
  private updateMicrophone(){
    const mic=microphone.getSnapshot();
    this.microphoneTalking=mic.enabled&&mic.talking;
    if(characterSpeechBlocked()&&(this.active||this.speech||this.queue.length)){
      window.clearTimeout(this.endTimer);window.clearTimeout(this.speechTimer);
      if(this.speech){this.speech.onend=null;this.speech.onerror=null;window.speechSynthesis.cancel();this.speech=undefined;}
      this.naturalVoice?.stop();
      this.avatar?.stopSpeech();
      this.active=null;this.queue=[];this.speaking=false;this.nextChatter=6+Math.random()*8;this.emit();
    }
    if(!characterSpeechBlocked()&&!this.active&&this.queue.length)this.next();
    return mic;
  }
  private tick=(time:number)=>{
    if(this.disposed) return;
    const dt=this.lastTime?Math.min(0.1,(time-this.lastTime)/1000):0;this.lastTime=time;this.age+=dt;this.reactionAge+=dt;
    const mic=this.updateMicrophone();
    this.naturalVoice?.tick();
    if(this.footSwingAge<0) {
      this.nextFootSwing-=dt;
      if(this.nextFootSwing<=0)this.footSwingAge=0;
    } else {
      this.footSwingAge+=dt;
      if(this.footSwingAge>=5) {this.footSwingAge=-1;this.nextFootSwing=12+Math.random()*16;}
    }
    this.swaggerRemaining=Math.max(0,this.swaggerRemaining-dt);this.swaggerAge+=dt;
    if(!this.active) {
      if(this.antic<0) {this.nextAntic-=dt;if(this.nextAntic<=0)this.startAntic();}
      else {this.anticAge+=dt;if(this.anticAge>=3.2)this.antic=-1;}
    } else this.antic=-1;
    if(!voiceDictation.getSnapshot().active&&!characterSpeechBlocked()&&this.connected && (this.settings?.gamerAutoLikes!==false || this.settings?.gamerAutoGifts!==false)) {
      this.nextLikes-=dt;
      if(this.nextLikes<=0 && !this.active && !this.queue.length) {
        const gift=this.settings?.gamerAutoGifts!==false && (this.settings?.gamerAutoLikes===false || this.supportTurn%3!==2);
        this.enqueue(this.youtubeMode?{id:'yt-support-'+this.age,text:'Sohbete katılın arkadaşlar! Katıl yazarak tarlaya girebilir, farklı yorumlarla hızlanabilirsiniz. Yayına gelen yeni beğeniler de hepimize kısa bir hız desteği oluyor!',kind:'chatter',pitch:1.08}:gift?this.reactions.support():this.reactions.likes());
        this.supportTurn++;this.nextLikes=60+Math.random()*30;
      }
    }
    if(!voiceDictation.getSnapshot().active&&!characterSpeechBlocked()&&this.settings?.gamerChatter!==false && !this.settings?.muted && (this.settings?.sfxVolume??60)>0 && !document.hidden && navigator.userActivation?.hasBeenActive) {
      this.nextChatter-=dt;
      if(this.nextChatter<=0 && !this.active && !this.queue.length) {
        const invite=this.farmMode && this.farmChatterTurn++%3===0;
        const invitation=Math.floor((this.farmChatterTurn-1)/3)%CHAT_INVITATIONS.length;
        this.enqueue(invite?{id:'farm-invite-'+this.age,text:CHAT_INVITATIONS[invitation],kind:'chatter',pitch:1.08}:this.reactions.chatter());
      }
    }
    const m=this.model,t=this.age,celebrate=this.active?.kind==='gift',greet=this.active?.kind==='follow' || this.active?.kind==='greeting';
    m.body.position.y=1.35+Math.sin(t*2.2)*0.025+(celebrate?Math.abs(Math.sin(this.reactionAge*7))*0.12:0);
    m.head.rotation.y=this.active?Math.sin(t*3)*0.12:Math.sin(t*0.7)*0.09-0.16;
    m.head.rotation.z=celebrate?Math.sin(t*9)*0.1:0;
    if(this.active?.kind==='chatter') m.head.rotation.z=Math.sin(t*3)*0.06;
    m.head.rotation.x=0;m.body.rotation.z=0;m.body.rotation.x=0;m.body.position.x=0;m.body.position.z=0;
    m.mouth.scale.y=mic.enabled&&mic.level>0?1+mic.level*5:this.speaking?1+Math.abs(Math.sin(t*21))*4:1;
    const blink=t%4.4>4.25;for(const eye of m.eyes) eye.scale.y=blink?0.1:1;
    m.leftHand.position.y=greet?2.6+Math.sin(t*10)*0.2:2.05+Math.abs(Math.sin(t*15))*0.04;
    m.leftHand.position.x=greet?-1.1:-0.55;
    m.leftHand.position.z=1.4;
    m.leftArm.rotation.z=greet?-0.5:0;
    m.leftArm.rotation.x=0;
    m.rightHand.position.x=1.1+Math.sin(t*3.1)*0.08;m.rightHand.position.y=2.04+Math.abs(Math.sin(t*12))*0.025;
    for(const eye of m.eyes) {eye.scale.x=1;eye.scale.z=1;}
    if(this.antic>=0) {
      const a=this.anticAge,envelope=Math.sin(Math.min(1,a/3.2)*Math.PI);
      if(this.antic===0) { // Scratch his head, wondering what just happened in the game.
        m.leftHand.position.set(-0.75,2.05+envelope*2,1.4-envelope*1.2);
        m.leftHand.position.x+=Math.sin(a*18)*0.05*envelope;
        m.leftArm.rotation.x=-envelope*0.8;m.head.rotation.z=envelope*0.23;
      } else if(this.antic===1) { // A tiny seated victory dance.
        m.body.position.y+=Math.abs(Math.sin(a*10))*0.25*envelope;
        m.body.rotation.z=Math.sin(a*10)*0.16*envelope;
        m.head.rotation.z=-m.body.rotation.z;
      } else if(this.antic===2) { // Surprised double take toward the audience.
        m.head.rotation.y=Math.sin(a*6)*0.55*envelope;
        m.head.rotation.x=-0.16*envelope;
        m.mouth.scale.y=1+5*envelope;
        for(const eye of m.eyes) eye.scale.set(1+envelope*0.35,1+envelope*0.35,1);
      } else { // Dramatic slow nod, then back to the keyboard.
        m.head.rotation.x=Math.sin(a*9)*0.24*envelope;
        m.body.rotation.x=Math.sin(a*4)*0.1*envelope;
        m.rightHand.position.y+=Math.abs(Math.sin(a*12))*0.16*envelope;
      }
    }
    const swagger=celebrate || this.swaggerRemaining>0;
    m.sunglasses.visible=swagger;
    if(swagger) {
      const settle=THREE.MathUtils.smoothstep(this.swaggerAge,0,0.8);
      m.sunglasses.position.y=(1-settle)*0.58;
      m.body.rotation.x=-0.18*settle;m.body.position.z=-0.14*settle;
      m.body.position.y=1.35+Math.sin(t*2)*0.015;
      m.head.rotation.x=-0.1*settle;m.head.rotation.y=0.12+Math.sin(t*1.5)*0.09;
      m.head.rotation.z=Math.sin(t*1.3)*0.045;
      if(this.swaggerAge<1.5) {
        const adjust=Math.sin(Math.min(1,this.swaggerAge/1.5)*Math.PI);
        m.leftHand.position.set(-0.6,2.05+adjust*1.95,1.4-adjust*0.6);
        m.leftArm.rotation.x=-adjust;
      } else {m.leftHand.position.set(-0.95,1.75,0.6);m.leftArm.rotation.z=-0.18;}
    }
    for(let i=0;i<m.keys.length;i++) m.keys[i].scale.y=1+Math.max(0,Math.sin(t*8+i*0.8))*0.8;
    const footEnvelope=this.footSwingAge<0?0:Math.sin(this.footSwingAge/5*Math.PI);
    m.legs.forEach((leg,index)=>{
      leg.rotation.x=-footEnvelope*(0.15+0.32*(Math.sin(this.footSwingAge*5+index*Math.PI)+1)/2);
      leg.rotation.z=footEnvelope*Math.sin(this.footSwingAge*2+index)*0.025;
    });
    if(this.connected&&this.broadcastStartedAt!==undefined)this.broadcastSeconds=(Date.now()-this.broadcastStartedAt)/1000;
    if(this.room?.visible)this.room.animateNeon(t,this.broadcastSeconds);
    this.avatar?.update(t,dt);
    this.renderer?.render(this.scene,this.camera);this.frame=requestAnimationFrame(this.tick);
  };
  public dispose():void {
    microphone.stop();
    this.disposed=true;this.resetGame();cancelAnimationFrame(this.frame);this.observer.disconnect();
    window.removeEventListener('resize',this.resize);window.removeEventListener('pointerdown',this.unlock);window.removeEventListener('keydown',this.unlock);
    this.avatar?.dispose();this.gamingChair?.dispose();
    disposeChickenObject(this.model.root);this.renderer?.domElement.remove();this.renderer?.dispose();
    if(this.room) {
      this.room.disposePortrait();
      this.room.traverse(object=>{if(object instanceof THREE.Mesh)for(const material of Array.isArray(object.material)?object.material:[object.material])if('map' in material)(material.map as THREE.Texture|null)?.dispose();});
      disposeChickenObject(this.room);
    }
  }
}
