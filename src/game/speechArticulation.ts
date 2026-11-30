export interface MouthShape { jaw:number; round:number; wide:number; closed:number }
export function mouthShapeFor(character:string):MouthShape {
  const c=character.toLocaleLowerCase('tr-TR');
  if(/[mbp]/u.test(c))return {jaw:0.01,round:0,wide:0,closed:1};
  if(/[oöuü]/u.test(c))return {jaw:0.48,round:1,wide:0,closed:0};
  if(/[eiı]/u.test(c))return {jaw:0.3,round:0,wide:1,closed:0};
  if(/[aâ]/u.test(c))return {jaw:0.85,round:0,wide:0.3,closed:0};
  if(/[fv]/u.test(c))return {jaw:0.12,round:0,wide:0.25,closed:0.55};
  if(/[\s.,!?;:]/u.test(c)||!c)return {jaw:0,round:0,wide:0,closed:0};
  return {jaw:0.23,round:0.1,wide:0.15,closed:0};
}
function duration(c:string) {
  return /[.!?]/u.test(c)?0.26:/[,;:]/u.test(c)?0.15:/\s/u.test(c)?0.045:/[aeıioöuüâ]/iu.test(c)?0.11:0.065;
}
// Approximate Turkish articulation from text; browser word boundaries correct timing when available.
export class SpeechArticulation {
  private text='';private offsets:number[]=[];private startedAt=0;private anchorTime=0;private anchorOffset=0;private rate=1;
  active=false;
  start(text:string,time:number,rate=1) {
    this.text=text;this.startedAt=time;this.anchorTime=time;this.anchorOffset=0;this.rate=rate;this.active=true;
    this.offsets=[];let total=0;for(const c of text){this.offsets.push(total);total+=duration(c)/rate;}
    this.offsets.push(total);
  }
  boundary(index:number,time:number) {if(this.active&&index>=0&&index<this.text.length){this.anchorOffset=this.offsets[index]??0;this.anchorTime=time;}}
  stop(){this.active=false;}
  sample(time:number):MouthShape {
    if(!this.active)return mouthShapeFor('');
    const cursor=this.anchorOffset+Math.max(0,time-this.anchorTime);
    let index=0;while(index<this.text.length&&this.offsets[index+1]<=cursor)index++;
    if(index>=this.text.length)return mouthShapeFor('');
    const current=mouthShapeFor(this.text[index]);
    const span=Math.max(0.001,this.offsets[index+1]-this.offsets[index]);
    const phase=(cursor-this.offsets[index])/span;
    // Blend toward the following sound before the current articulation ends.
    const next=mouthShapeFor(this.text[index+1]??'');
    const blend=Math.max(0,Math.min(1,(phase-0.65)/0.35));
    return {jaw:current.jaw+(next.jaw-current.jaw)*blend,round:current.round+(next.round-current.round)*blend,wide:current.wide+(next.wide-current.wide)*blend,closed:current.closed+(next.closed-current.closed)*blend};
  }
}
