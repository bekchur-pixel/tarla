export interface MicrophoneSnapshot {enabled:boolean;pending:boolean;level:number;talking:boolean;error:string;sensitivity:number;deviceId:string}
export class VoiceEnvelope {
  level=0;talking=false;private holdUntil=0;
  update(samples:Float32Array,now:number,sensitivity=75){
    let energy=0;for(const value of samples)energy+=value*value;
    const rms=Math.sqrt(energy/Math.max(1,samples.length));
    const threshold=0.025*Math.pow(0.08,Math.max(0,Math.min(100,sensitivity))/100);
    // Give quiet speech visible movement without amplifying samples below the noise gate.
    const target=rms>threshold?Math.min(1,Math.sqrt((rms-threshold)/Math.max(0.02,threshold*4))):0;
    this.level+=(target-this.level)*(target>this.level?0.6:0.25);
    if(rms>threshold)this.holdUntil=now+700;
    this.talking=rms>threshold||now<this.holdUntil;
    if(this.level<0.005)this.level=0;
    return {level:this.level,talking:this.talking};
  }
}
class MicrophoneController {
  private snapshot:MicrophoneSnapshot={enabled:false,pending:false,level:0,talking:false,error:'',sensitivity:75,deviceId:''};
  private listeners=new Set<()=>void>();
  private stream?:MediaStream;private context?:AudioContext;private source?:MediaStreamAudioSourceNode;private frame=0;private generation=0;
  getSnapshot=()=>this.snapshot;
  subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
  private publish(patch:Partial<MicrophoneSnapshot>){this.snapshot={...this.snapshot,...patch};for(const listener of this.listeners)listener();}
  setSensitivity(value:number){this.publish({sensitivity:value});}
  stop=()=>{
    this.generation++;cancelAnimationFrame(this.frame);this.source?.disconnect();this.source=undefined;
    this.stream?.getTracks().forEach(track=>{track.onended=null;track.stop();});this.stream=undefined;
    const context=this.context;this.context=undefined;if(context)void context.close().catch(()=>{});
    this.publish({enabled:false,pending:false,level:0,talking:false});
  };
  async start(deviceId=''){
    this.stop();const generation=this.generation;this.publish({pending:true,error:'',deviceId});
    try {
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('Mikrofon için oyunu localhost veya HTTPS üzerinden aç.');
      const stream=await navigator.mediaDevices.getUserMedia({audio:{...(deviceId?{deviceId:{exact:deviceId}}:{}),echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
      if(generation!==this.generation){stream.getTracks().forEach(track=>track.stop());return;}
      this.stream=stream;const context=new AudioContext();this.context=context;await context.resume();
      if(generation!==this.generation)return;
      const source=context.createMediaStreamSource(stream);this.source=source;
      const analyser=context.createAnalyser();analyser.fftSize=1024;source.connect(analyser);
      // Deliberately no connection to context.destination: never monitor microphone audio.
      const samples=new Float32Array(analyser.fftSize),envelope=new VoiceEnvelope();let lastNotify=0;
      this.publish({enabled:true,pending:false});
      for(const track of stream.getAudioTracks())track.onended=()=>{this.stop();this.publish({error:'Mikrofon bağlantısı kesildi. Yeniden açabilirsin.'});};
      const tick=(now:number)=>{
        if(generation!==this.generation)return;
        analyser.getFloatTimeDomainData(samples);const voice=envelope.update(samples,now,this.snapshot.sensitivity);
        if(now-lastNotify>=50){lastNotify=now;this.publish(voice);}
        this.frame=requestAnimationFrame(tick);
      };
      this.frame=requestAnimationFrame(tick);
    }catch(error){
      if(generation!==this.generation)return;
      this.stop();const name=error instanceof DOMException?error.name:'';
      this.publish({error:name==='NotAllowedError'?'Mikrofon izni verilmedi. Tarayıcının site izinlerinden mikrofonu aç.':name==='NotFoundError'?'Mikrofon bulunamadı.':name==='NotReadableError'?'Mikrofon açılamadı. Cihazı kullanan uygulamaları kontrol et.':error instanceof Error?error.message:'Mikrofon başlatılamadı.'});
    }
  }
}
export const microphone=new MicrophoneController();
