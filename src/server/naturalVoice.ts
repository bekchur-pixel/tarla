import {EdgeTTS} from 'node-edge-tts';
export interface NaturalVoiceWord {charIndex:number;start:number;end:number}
export interface NaturalVoiceResult {voice:string;audio:string;words:NaturalVoiceWord[]}
type Chunk=Buffer|{part:string;start:number;end:number};
export const NATURAL_FEMALE_VOICE='tr-TR-EmelNeural';
export class NaturalVoiceService {
  private cache=new Map<string,NaturalVoiceResult>();
  private pending=new Map<string,Promise<NaturalVoiceResult>>();
  constructor(private synthesize:(text:string)=>AsyncIterable<Chunk>=(text)=>new EdgeTTS({voice:NATURAL_FEMALE_VOICE,lang:'tr-TR',outputFormat:'audio-24khz-48kbitrate-mono-mp3',rate:'-3%',saveSubtitles:true,timeout:15000,proxy:process.env.HTTPS_PROXY||process.env.HTTP_PROXY}).streamAudio(text)){}
  async generate(input:unknown):Promise<NaturalVoiceResult> {
    if(typeof input!=='string'||!input.trim()||input.length>1000)throw new Error('Ses metni 1–1000 karakter olmalı.');
    const text=input.trim();
    const cached=this.cache.get(text);if(cached)return cached;
    const running=this.pending.get(text);if(running)return running;
    if(this.pending.size>=2)throw new Error('Ses servisi meşgul. Biraz sonra tekrar dene.');
    const job=(async()=>{
      const chunks:Buffer[]=[],words:NaturalVoiceWord[]=[];let charIndex=0,bytes=0;
      for await(const chunk of this.synthesize(text)) {
        if(Buffer.isBuffer(chunk)){bytes+=chunk.length;if(bytes>2_000_000)throw new Error('Ses kaydı fazla uzun.');chunks.push(chunk);}
        else {
          const index=text.toLocaleLowerCase('tr-TR').indexOf(chunk.part.toLocaleLowerCase('tr-TR'),charIndex);
          words.push({charIndex:index<0?charIndex:index,start:chunk.start,end:chunk.end});
          charIndex=(index<0?charIndex:index)+chunk.part.length;
        }
      }
      if(!bytes)throw new Error('Kadın sesi üretilemedi.');
      const result={voice:NATURAL_FEMALE_VOICE,audio:Buffer.concat(chunks).toString('base64'),words};
      this.cache.set(text,result);while(this.cache.size>24)this.cache.delete(this.cache.keys().next().value!);
      return result;
    })();
    this.pending.set(text,job);
    try{return await job;}finally{this.pending.delete(text);}
  }
}
