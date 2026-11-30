import type { StreamEventPayload, YouTubeLiveStatus } from '../types/game';

export function youtubeVideoId(value:string):string|null {
  const input=value.trim();if(/^[\w-]{11}$/.test(input))return input;
  try {
    const url=new URL(input);if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
    if(url.hostname==='youtu.be')return youtubeVideoId(url.pathname.slice(1).split('/')[0]);
    if(!['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(url.hostname))return null;
    const id=url.searchParams.get('v')??url.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]{11})(?:\/|$)/)?.[1];
    return id&&/^[\w-]{11}$/.test(id)?id:null;
  }catch{return null;}
}
export interface YouTubeMessage {
  id?:string;snippet?:{type?:string;publishedAt?:string;displayMessage?:string;textMessageDetails?:{messageText?:string};superChatDetails?:{amountDisplayString?:string;userComment?:string};superStickerDetails?:{amountDisplayString?:string}};
  authorDetails?:{channelId?:string;displayName?:string;profileImageUrl?:string};
}
export function youtubeChatEvent(message:YouTubeMessage):StreamEventPayload|null {
  const s=message.snippet,a=message.authorDetails;
  if(!message.id||!a?.channelId||!s)return null;
  const paid=s.type==='superChatEvent'||s.type==='superStickerEvent';
  if(!paid&&s.type!=='textMessageEvent')return null;
  const text=(s.textMessageDetails?.messageText??s.superChatDetails?.userComment??s.displayMessage??'').slice(0,500);
  // Channel suffix keeps similarly named viewers separate and stable across messages.
  const username=(a.displayName??'izleyici').slice(0,40)+'·'+a.channelId.slice(-8);
  return {id:'yt-'+message.id,source:'youtube',username,avatarUrl:a.profileImageUrl,action:paid?'random_gift':'chat_command',label:paid?'Super Chat':text,detail:text,giftName:paid?(s.type==='superStickerEvent'?'Super Sticker':'Super Chat'):undefined,amount:1,timestamp:Date.parse(s.publishedAt??'')||Date.now()};
}

class YouTubeApiError extends Error {constructor(public reason:string){super(reason);}}
function friendly(error:unknown):string {
  const reason=error instanceof YouTubeApiError?error.reason:'';
  if(/quota|dailyLimit/i.test(reason))return 'YouTube API kotası doldu. Google Cloud kotasını kontrol edin.';
  if(/keyInvalid|forbidden|accessNotConfigured|ipRefererBlocked/i.test(reason))return 'API anahtarını, YouTube Data API v3 etkinliğini ve anahtar kısıtlarını kontrol edin.';
  if(/liveChatEnded|liveChatDisabled|liveChatNotFound/i.test(reason))return 'Canlı sohbet kapalı veya yayın sona erdi.';
  return error instanceof YouTubeApiError?'YouTube verileri alınamadı. API anahtarı ve yayın erişimini kontrol edin.':'YouTube bağlantısı kesildi. İnternet bağlantısını kontrol edip yeniden bağlanın.';
}
export class YouTubeLive {
  status:YouTubeLiveStatus={state:'disconnected',username:'',viewerCount:0,platform:'youtube'};
  private generation=0;
  private controller?:AbortController;
  private timer?:ReturnType<typeof setTimeout>;
  private seen=new Set<string>();
  constructor(private emit:(event:StreamEventPayload)=>void,private publish:(status:YouTubeLiveStatus)=>void,private request:typeof fetch=fetch){}
  private set(patch:Partial<YouTubeLiveStatus>){this.status={...this.status,...patch};this.publish(this.status);}
  disconnect(){this.generation++;clearTimeout(this.timer);this.controller?.abort();this.controller=undefined;this.seen.clear();this.set({state:'disconnected',errorMessage:undefined});}
  async connect(input:string,key:string,communityLikes=true,pollSeconds=15):Promise<void> {
    const videoId=youtubeVideoId(input);
    if(!videoId)throw new Error('Geçerli bir YouTube canlı yayın bağlantısı veya video kimliği girin.');
    if(!key.trim())throw new Error('YouTube Data API v3 anahtarı gerekli.');
    this.disconnect();const generation=this.generation;this.controller=new AbortController();
    const controller=this.controller;
    const active=()=>generation===this.generation&&!controller.signal.aborted;
    const interval=Math.max(10,Math.min(60,Number(pollSeconds)||15))*1000;
    this.set({state:'connecting',videoId,username:'YouTube',viewerCount:0,ownerAvatarUrl:undefined,title:undefined,likeCount:undefined,subscriberCount:undefined,subscribersHidden:undefined,subscriberError:undefined,communityLikes,pollSeconds:interval/1000});
    const api=async(path:string,params:Record<string,string>)=>{
      const url=new URL('https://www.googleapis.com/youtube/v3/'+path);
      Object.entries({...params,key:key.trim()}).forEach(([name,value])=>url.searchParams.set(name,value));
      const response=await this.request(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
      const data=await response.json();
      if(!response.ok)throw new YouTubeApiError(data?.error?.errors?.[0]?.reason??'apiError');
      return data;
    };
    let page:string|undefined,chatId:string,highWater:number|undefined,lastStats=0,failures=0;
    const stats=async()=>{
      const data=await api('videos',{part:'snippet,liveStreamingDetails,statistics',id:videoId});
      if(!active())return;
      const video=data.items?.[0];
      if(!video?.liveStreamingDetails?.activeLiveChatId)throw new YouTubeApiError('liveChatEnded');
      chatId=video.liveStreamingDetails.activeLiveChatId;
      const likes=video.statistics?.likeCount===undefined?undefined:Number(video.statistics.likeCount);
      if(likes!==undefined&&Number.isFinite(likes)){
        if(highWater!==undefined&&communityLikes&&likes>highWater)this.emit({id:'yt-likes-'+videoId+'-'+likes,source:'youtube',community:true,username:'YouTube yayını',action:'like_wave',label:'Ortak beğeni desteği',amount:likes-highWater,timestamp:Date.now()});
        highWater=Math.max(highWater??likes,likes);
      }
      lastStats=Date.now();
      this.set({username:video.snippet?.channelTitle??'YouTube',title:video.snippet?.title,viewerCount:Number(video.liveStreamingDetails.concurrentViewers??0),likeCount:likes});
      if(video.snippet?.channelId){
        try {
          const channels=await api('channels',{part:'statistics,snippet',id:video.snippet.channelId});
          if(!active())return;
          const stats=channels.items?.[0]?.statistics;
          const count=stats?.subscriberCount===undefined?undefined:Number(stats.subscriberCount);
          const hidden=stats?.hiddenSubscriberCount===true;
          const thumbnails=channels.items?.[0]?.snippet?.thumbnails;
          this.set({ownerAvatarUrl:thumbnails?.high?.url??thumbnails?.medium?.url??thumbnails?.default?.url,subscriberCount:!hidden&&count!==undefined&&Number.isFinite(count)&&count>=0?count:undefined,subscribersHidden:hidden,subscriberError:stats?undefined:'Abone sayısı alınamadı.'});
        }catch {if(active())this.set({subscriberCount:undefined,subscriberError:'Abone sayısı güncellenemedi.'});}
      }
    };
    const chat=async(initial=false)=>{
      const data=await api('liveChat/messages',{part:'id,snippet,authorDetails',liveChatId:chatId,maxResults:'200',...(page?{pageToken:page}:{})});
      if(!active())return interval;
      if(data.offlineAt)throw new YouTubeApiError('liveChatEnded');
      for(const item of (data.items??[]) as YouTubeMessage[]){
        if(!item.id||this.seen.has(item.id))continue;
        this.seen.add(item.id);
        // Initial history is a baseline: old comments and paid messages must never trigger actions.
        if(!initial){const event=youtubeChatEvent(item);if(event)this.emit(event);}
      }
      if(this.seen.size>5000)this.seen=new Set([...this.seen].slice(-2500));
      page=data.nextPageToken??page;
      return Math.max(interval,Number(data.pollingIntervalMillis)||0);
    };
    const poll=async()=>{
      if(!active())return;
      let delay=interval;
      try {delay=await chat();if(active()&&Date.now()-lastStats>=60000)await stats();if(!active())return;failures=0;this.set({state:'connected',errorMessage:undefined});}
      catch(error){
        if(!active())return;
        const permanent=error instanceof YouTubeApiError&&!/rateLimitExceeded|backendError|internalError/.test(error.reason);
        if(permanent||++failures>=3){this.set({state:'error',errorMessage:friendly(error)});controller.abort();return;}
        delay=Math.min(60000,interval*2**failures);this.set({errorMessage:'Bağlantı yenileniyor…'});
      }
      if(active())this.timer=setTimeout(()=>poll(),delay);
    };
    try {await stats();if(!active())return;const delay=await chat(true);if(!active())return;this.set({state:'connected'});this.timer=setTimeout(()=>poll(),delay);}
    catch(error){if(!active())return;this.set({state:'error',errorMessage:friendly(error)});controller.abort();throw new Error(friendly(error));}
  }
}
