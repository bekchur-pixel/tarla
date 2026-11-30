import type {NaturalVoiceResult} from '../server/naturalVoice';
let status='';const listeners=new Set<()=>void>();
function publish(message:string){status=message;for(const listener of listeners)listener();}
export const naturalVoiceStatus={getSnapshot:()=>status,subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};}};
export interface VoiceCallbacks {onStart:()=>void;onEnd:()=>void;onError:(message:string)=>void;onWord:(index:number,late:number)=>void}
export class NaturalVoicePlayer {
  private audio?:HTMLAudioElement;private request?:AbortController;private url?:string;private generation=0;
  private onWord?:VoiceCallbacks['onWord'];
  private words:NaturalVoiceResult['words']=[];private nextWord=0;
  constructor(private fetcher:typeof fetch=(...args)=>fetch(...args),private createAudio:()=>HTMLAudioElement=()=>new Audio()){}
  async speak(text:string,volume:number,callbacks:VoiceCallbacks):Promise<void> {
    this.stop();const generation=this.generation;const request=new AbortController();this.request=request;
    const timeout=setTimeout(()=>request.abort(),20000);
    publish('Doğal kadın sesi hazırlanıyor…');
    try {
      const response=await this.fetcher('/api/character/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text}),signal:request.signal});
      if(!response.ok){const result=await response.json().catch(()=>({}));throw new Error(result.error||'Kadın sesi şu anda kullanılamıyor.');}
      const result=await response.json() as NaturalVoiceResult;
      if(generation!==this.generation)return;
      const bytes=Uint8Array.from(atob(result.audio),character=>character.charCodeAt(0));
      this.url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
      const audio=this.createAudio();this.audio=audio;audio.src=this.url;audio.volume=Math.max(0,Math.min(1,volume));
      this.words=result.words??[];this.nextWord=0;let started=false;
      audio.onplaying=()=>{if(generation===this.generation&&!started){started=true;publish('Emel · Doğal Türkçe kadın sesi');callbacks.onStart();}};
      audio.onended=()=>{if(generation===this.generation){this.stop();publish('');callbacks.onEnd();}};
      audio.onerror=()=>{if(generation===this.generation){this.stop();const message='Kadın sesi oynatılamadı. Sayfaya tıklayıp tekrar dene.';publish(message);callbacks.onError(message);}};
      this.onWord=callbacks.onWord;
      await audio.play();
    }catch(error){if(generation===this.generation){this.stop();const message=error instanceof Error&&error.name!=='AbortError'?error.message:'Kadın sesi bağlantısı zaman aşımına uğradı. İnterneti kontrol et.';publish(message);callbacks.onError(message);}}
    finally{clearTimeout(timeout);}
  }
  tick(){const audio=this.audio;if(!audio||audio.paused)return;const now=audio.currentTime*1000;while(this.nextWord<this.words.length&&this.words[this.nextWord].start<=now){const word=this.words[this.nextWord++];this.onWord?.(word.charIndex,Math.max(0,(now-word.start)/1000));}}
  setVolume(volume:number){if(this.audio)this.audio.volume=Math.max(0,Math.min(1,volume));}
  stop(){this.generation++;this.request?.abort();this.request=undefined;if(this.audio){this.audio.onplaying=null;this.audio.onended=null;this.audio.onerror=null;this.audio.pause();this.audio.removeAttribute('src');this.audio.load();this.audio=undefined;}if(this.url)URL.revokeObjectURL(this.url);this.url=undefined;this.words=[];this.nextWord=0;this.onWord=undefined;}
}
