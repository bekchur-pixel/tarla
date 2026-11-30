import { microphone } from './microphone';
interface Recognition {
  lang:string;continuous:boolean;interimResults:boolean;maxAlternatives:number;
  onresult:((event:{results:ArrayLike<{isFinal:boolean;[index:number]:{transcript:string}}>})=>void)|null;
  onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null;
  start():void;stop():void;abort():void;
}
type RecognitionWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export class VoiceDictation {
  private snapshot={active:false,listening:false,waiting:false,continuous:false,text:'',error:''};
  private recognition?:Recognition;private timer?:ReturnType<typeof setTimeout>;private silenceTimer?:ReturnType<typeof setTimeout>;private unsubscribe?:()=>void;
  private callback?: (text:string)=>void;private repeat=false;private pendingText='';
  private listeners=new Set<()=>void>();
  getSnapshot=()=>this.snapshot;
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
  private publish(patch:Partial<typeof this.snapshot>){this.snapshot={...this.snapshot,...patch};for(const listener of this.listeners)listener();}
  private detach(){
    clearTimeout(this.timer);clearTimeout(this.silenceTimer);
    const recognition=this.recognition;this.recognition=undefined;
    if(recognition){recognition.onresult=null;recognition.onerror=null;recognition.onend=null;try{recognition.abort();}catch{}}
  }
  cancel=()=>{
    this.detach();this.unsubscribe?.();this.unsubscribe=undefined;this.callback=undefined;this.pendingText='';
    this.publish({active:false,listening:false,waiting:false});
  };
  finish=()=>{try{this.recognition?.stop();}catch{this.cancel();}};
  allowsPlayback(text:string){return !this.snapshot.active||(this.snapshot.waiting&&text===this.pendingText);}
  playbackFinished(text:string){
    if(!this.repeat||!this.snapshot.active||!this.snapshot.waiting||text!==this.pendingText)return;
    this.pendingText='';this.publish({waiting:false});
    this.timer=setTimeout(()=>this.listen(),800);
  }
  start(onText:(text:string)=>void,repeat=false){
    this.cancel();
    const browser=window as RecognitionWindow;
    if(!(browser.SpeechRecognition??browser.webkitSpeechRecognition)){this.publish({error:'Bu tarayıcı ses tanımayı desteklemiyor. Güncel Chrome veya Edge ile dene.'});return;}
    microphone.stop();this.callback=onText;this.repeat=repeat;
    this.publish({active:true,continuous:repeat,error:''});
    window.speechSynthesis?.cancel();
    this.unsubscribe=microphone.subscribe(()=>{const mic=microphone.getSnapshot();if(mic.enabled||mic.pending)this.cancel();});
    this.listen();
  }
  private listen(){
    if(!this.snapshot.active)return;
    this.detach();
    const browser=window as RecognitionWindow,Constructor=browser.SpeechRecognition??browser.webkitSpeechRecognition;
    if(!Constructor){this.cancel();return;}
    const recognition=new Constructor();this.recognition=recognition;
    recognition.lang='tr-TR';recognition.continuous=this.repeat;recognition.interimResults=true;recognition.maxAlternatives=1;
    let finalText='',silent=false;
    this.publish({listening:true,waiting:false,text:'',error:''});
    recognition.onresult=event=>{
      if(this.recognition!==recognition)return;
      let preview='';finalText='';
      for(let i=0;i<event.results.length;i++){const result=event.results[i],text=result[0]?.transcript??'';preview+=text+' ';if(result.isFinal)finalText+=text+' ';}
      this.publish({text:preview.trim().slice(0,500)});
      if(this.repeat&&preview.trim()){
        clearTimeout(this.silenceTimer);
        this.silenceTimer=setTimeout(()=>this.finish(),1400);
      }
    };
    recognition.onerror=event=>{
      if(this.recognition!==recognition)return;
      if(this.repeat&&event.error==='no-speech'){silent=true;return;}
      const errors:Record<string,string>={'not-allowed':'Mikrofon izni verilmedi. Tarayıcı site izinlerini kontrol et.','service-not-allowed':'Tarayıcının ses tanıma hizmetine izin verilmiyor.','audio-capture':'Mikrofon açılamadı.','no-speech':'Konuşma algılanmadı. Tekrar deneyebilirsin.','network':'Ses tanıma hizmetine ulaşılamadı. İnternet bağlantısını kontrol et.','language-not-supported':'Bu tarayıcı Türkçe ses tanımayı desteklemiyor.'};
      this.cancel();this.publish({error:errors[event.error]??'Ses tanıma durdu. Tekrar deneyebilirsin.'});
    };
    recognition.onend=()=>{
      if(this.recognition!==recognition)return;
      const text=finalText.trim().slice(0,500),callback=this.callback;
      this.detach();
      if(text){
        if(this.repeat){this.pendingText=text;this.publish({listening:false,waiting:true,text});}
        else this.cancel();
        callback?.(text);
      }else if(this.repeat&&this.snapshot.active){
        this.publish({listening:false});this.timer=setTimeout(()=>this.listen(),1000);
      }else {this.cancel();if(!silent)this.publish({error:'Okunacak bir cümle algılanmadı. Tekrar dene.'});}
    };
    try {recognition.start();this.timer=setTimeout(()=>this.finish(),30000);}
    catch {this.cancel();this.publish({error:'Ses tanıma başlatılamadı. Mikrofon iznini ve tarayıcı desteğini kontrol et.'});}
  }
}
export const voiceDictation=new VoiceDictation();
export function characterSpeechBlocked(){return microphone.getSnapshot().enabled||voiceDictation.getSnapshot().listening;}
