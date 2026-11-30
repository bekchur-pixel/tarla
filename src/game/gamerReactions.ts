import type { StreamEventPayload } from '../types/game';
export const MANUAL_SPEECH_PREFIX = '__publisher_speech__:';

export interface GamerReaction { id: string; text: string; kind: 'follow' | 'gift' | 'likes' | 'chatter' | 'greeting' | 'support'; pitch: number }
export function isWellbeingMessage(text:string): boolean {
  const normalized=text.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  return /\b(?:iyiyim+|iyiyiz|iyidir|iyilik|iyiym|iiyim|iyi yim|iyi sen|iyi siz|nasilsin|nasilsiniz|naber|nbr|ne haber|ne var ne yok)\b/.test(normalized);
}
export function greetingKind(text: string): 'salam' | 'morning' | 'evening' | 'general' | null {
  const normalized=text.toLocaleLowerCase('tr-TR').normalize('NFKD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
  if(/\b(?:selam(?:in|un)?\s*aleykum|selamunaleykum|s a|sa)\b/.test(normalized)) return 'salam';
  if(/\b(?:gunaydin|hayirli sabahlar|iyi sabahlar)\b/.test(normalized)) return 'morning';
  if(/\b(?:iyi aksamlar|iyi geceler|hayirli aksamlar)\b/.test(normalized)) return 'evening';
  return /\b(?:slm|selam|selamlar|mrb|merhaba|merhabalar|iyi yayinlar|hayirli yayinlar|kolay gelsin|hos bulduk|naber|nbr|hello|hey|hi)\b/.test(normalized)?'general':null;
}
export { FARM_STORIES as GAMER_STORIES, FARM_CONVERSATION as GAMER_JOKES } from './farmConversation';
import { FARM_STORIES as GAMER_STORIES, FARM_CONVERSATION as GAMER_JOKES } from './farmConversation';
const gifts = new Set(['troll_army', 'random_gift', 'freeze', 'big_head_rain', 'dance_curse', 'slipper_rain', 'mega_boss', 'heal', 'shield', 'ban_hammer']);
export function spokenUsername(name: string): string {
  return name.replace(/·[\w-]{8}$/, '').replace(/[@_]+/g, ' ').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 32) || 'Arkadaşım';
}
export class GamerReactions {
  private seen = new Set<string>();
  private followed = new Set<string>();
  private nextLikeThanks = 0;
  private thankedLikers = new Set<string>();
  private sequence = 0;
  private jokeBag: number[] = [];
  private previousJoke = -1;
  private greeted = new Map<string,number>();
  private chatted = new Map<string,number>();
  private previousWellbeing = -1;
  private supportBag: number[] = [];
  private previousSupport = -1;
  private previousStory = -1;
  private previousGift = -1;
  private giftBag: number[] = [];
  private joinBag: number[] = [];
  private previousJoin = -1;
  private likeThanksBag: number[] = [];
  private previousLikeThanks = -1;
  constructor(private random: () => number = Math.random) {}
  farmJoin(username:string):GamerReaction {
    const user=spokenUsername(username);
    const lines=[
      user+' tarlaya katıldı. Hoş geldin! Orağı kap, hasada başlayalım!',
      user+' geldi! Hoş geldin, sana da bir sıra buğday ayırdık!',
      user+', hoş geldin! Çay molasını sonra veririz, tarla seni bekliyor!',
      user+' tarlada! Kadro büyüyor, tavuklar şimdiden tedirgin!',
      user+', aramıza hoş geldin! Toprak bizden, çalışkanlık senden!',
      user+' da geldi! Şimdi bu tarlanın işi biraz daha kolay!',
      user+', hoş geldin komşu! Çit yok, muhabbet bol, buyur tarlaya!',
      user+' hasada katıldı! Tavuk görürsen şaşırma, burada herkes biraz hareketli!',
      user+', hoş geldin! Ayakkabılar biraz tozlanacak ama muhabbet güzel!',
      user+' geldi arkadaşlar! Yeni çiftçimize yer açalım!',
      user+', tarlaya hoş geldin! İlk gün diye kaytarma hakkı vermiyoruz, haberin olsun!',
      user+' ekibe katıldı! Bakalım liderlikte kimlere komşu olacak!',
      user+', iyi ki geldin! Biz burada buğdayla birlikte muhabbet de yetiştiriyoruz!',
      user+' tarlada yerini aldı! Hoş geldin, bereketinle gelmişsindir!',
      user+', hoş geldin! Sandalyeyi çek diyecektim ama burada hasat var, önce bir tur atalım!',
    ];
    if(!this.joinBag.length)this.joinBag=lines.map((_,i)=>i);
    let position=Math.floor(this.random()*this.joinBag.length);
    if(this.joinBag[position]===this.previousJoin && this.joinBag.length>1)position=(position+1)%this.joinBag.length;
    const index=this.joinBag.splice(position,1)[0];this.previousJoin=index;
    return {id:'farm-join-'+ ++this.sequence,text:lines[index],kind:'greeting',pitch:1.06+this.random()*0.1};
  }
  chatter(): GamerReaction {
    if(!this.jokeBag.length) this.jokeBag=GAMER_JOKES.map((_,index)=>index);
    let position=Math.floor(this.random()*this.jokeBag.length);
    if(this.jokeBag[position]===this.previousJoke && this.jokeBag.length>1) position=(position+1)%this.jokeBag.length;
    const index=this.jokeBag.splice(position,1)[0];this.previousJoke=index;
    return {id:'chatter-'+ ++this.sequence,text:GAMER_JOKES[index],kind:'chatter',pitch:1.06+this.random()*0.14};
  }
  likes(): GamerReaction {
    const lines = ['Arkadaşlar beğenilere bir dokunalım! Ben de şu bölümü geçeyim!', 'Parmaklar çalışsın, beğeniler gelsin! Klavyenin hakkını verelim!', 'Oyuna daldım ama sizi unutmadım! Beğenilerle destek olabilirsiniz!'];
    return { id: 'likes-' + ++this.sequence, text: lines[Math.floor(this.random() * lines.length)], kind: 'likes', pitch: 1.12 };
  }
  support(): GamerReaction {
    const lines=[
      'Arkadaşlar bana bir gül atın da havam olsun! Üç piksel karizmam var, onu da sulayalım!',
      'Bir çay gönderen çıkar mı? Bu kadar konuşmaya boğazım değil, işlemcim kurudu!',
      'Hediyeleri bekliyorum arkadaşlar. Utanır mıyım diye düşündüm, düşündüm, yok, utanmıyormuşum!',
      'Şu yakışıklı oyuncuya bir gül yakışır! Yakışıklı kim diye aramayın, bütçemiz buna yetti!',
      'Gül olur, çay olur, hediyeleri alayım arkadaşlar! Yetenek yüklenmiyor ama moral hemen yükleniyor!',
      'Ben burada karizma yapıyorum, siz de bir gül patlatın! Tek kişilik şov zor oluyor!',
      'Hadi bir çay ısmarlayın da muhabbet uzasın! Dijitalim ama keyfim gayet gerçek!',
      'Bugün kendimi çok beğendim. Siz de beğendiyseniz bir gül gönderin, ortak noktadan yürüyelim!',
      'Gülleri görelim arkadaşlar! Çiçekçi açmıyorum, azıcık şımarmak istiyorum!',
      'Hediye atın arkadaşlar, açık açık söylüyorum! Gizemli adam olacaktım ama çay görünce karakter bozuldu!',
      'Bir gül göndereni görsem nasıl havalara girerim! Zaten ayaklar masanın altında, fark edilmez!',
      'Çaylar kimden geliyor? Ben masayı kurdum, sandalyeyi çektim. İkramda hafif sınıfta kaldık!',
    ];
    if(!this.supportBag.length)this.supportBag=lines.map((_,index)=>index);
    let position=Math.floor(this.random()*this.supportBag.length);
    if(this.supportBag[position]===this.previousSupport && this.supportBag.length>1)position=(position+1)%this.supportBag.length;
    const index=this.supportBag.splice(position,1)[0];this.previousSupport=index;
    return {id:'support-'+ ++this.sequence,text:lines[index],kind:'support',pitch:1.15};
  }
  story(): GamerReaction {
    let index=Math.floor(this.random()*GAMER_STORIES.length);
    if(index===this.previousStory)index=(index+1)%GAMER_STORIES.length;
    this.previousStory=index;
    return {id:'story-'+ ++this.sequence,text:GAMER_STORIES[index],kind:'chatter',pitch:1.08};
  }
  handle(event: StreamEventPayload, now: number): GamerReaction | null {
    if(event.source==='youtube'&&event.community)return null;
    if (event.giftJoin || this.seen.has(event.id)) return null;
    this.seen.add(event.id);
    if (this.seen.size > 500) this.seen.delete(this.seen.values().next().value!);
    const user = spokenUsername(event.username);
    if(event.source==='simulator' && event.action==='chat_command' && event.label.startsWith(MANUAL_SPEECH_PREFIX)) {
      const text=event.label.slice(MANUAL_SPEECH_PREFIX.length).trim().slice(0,500);
      return text?{id:event.id,text,kind:'greeting',pitch:1.05}:null;
    }
    if (event.action === 'follow_drop') {
      const key = event.username.trim().toLocaleLowerCase('tr-TR');
      if (this.followed.has(key)) return null;
      this.followed.add(key);
      if (this.followed.size > 1000) this.followed.delete(this.followed.values().next().value!);
      const lines = [user + ', takip için teşekkürler! Ekibe bir oyuncu daha geldi!', user + ', hoş geldin! Takibi kaptım, şimdi oyuna devam!', user + ', teşekkürler! Takip geldi, moralim yerine geldi!'];
      return { id: event.id, text: lines[Math.floor(this.random() * lines.length)], kind: 'follow', pitch: 1.1 };
    }
    if (event.giftName || event.giftId || gifts.has(event.action)) {
      const gift = (event.giftName || 'hediye').slice(0, 35);
      const lines = [
        user+', '+gift+' için teşekkürler! Şöhret beni hiç değiştirmedi arkadaşlar! Sadece gözlüklerim büyüdü!',
        user+', teşekkürler! Gözlüğü taktım, koltuğa yaslandım. Şöhret beni hiç değiştirmedi, ben zaten böyleydim!',
        user+', hediye için teşekkürler! Artık benimle konuşmak için menajerimle görüşün. Şaka şaka, menajer de benim!',
        user+', teşekkürler! Bir hediye geldi, omuzlar kendiliğinden yükseldi. Karizma otomatikmiş!',
        user+', '+gift+' geldi! Teşekkürler! Bekchur, sen oyna, ben biraz ünlü olayım!',
        user+', teşekkürler! Şöhret beni hiç değiştirmedi arkadaşlar. Sadece sandalyeyi bir tık geriye aldım!',
        user+', teşekkürler! Gözlüğü takınca kendimi sponsorlu sandım. Meğer yine aynı pikselmişim!',
        user+', hediyeyi kaptım, teşekkürler! Bekchur, bak sevenlerim gelmiş! Oyunu biraz benmişim gibi iyi oyna!',
      ];
      lines.push(
        user+', '+gift+' için sağ ol! Hasat bereketlendi, benim de yüzüm güldü!',
        user+', teşekkürler! Köy kahvesinde bunu anlatırım artık, biraz havam olsun!',
        user+', hediyeyi gördüm! Kalbim traktörden hızlı çalıştı, sağ ol!',
        user+', çok teşekkürler! Tarlaya güneş doğdu, benim de keyfim yerine geldi!',
        user+', '+gift+' geldi! Sana buradan kocaman bir selam, iyi ki varsın!',
        user+', sağ ol arkadaşım! Şimdi iki kat ciddi oturacağım, önemli biri oldum!',
        user+', teşekkür ederim! Ellerine sağlık, muhabbetimize neşe kattın!',
      );
      if(!this.giftBag.length)this.giftBag=lines.map((_,i)=>i);
      let position=Math.floor(this.random()*this.giftBag.length);
      if(this.giftBag[position]===this.previousGift && this.giftBag.length>1)position=(position+1)%this.giftBag.length;
      const index=this.giftBag.splice(position,1)[0];this.previousGift=index;
      return { id: event.id, text: lines[index], kind: 'gift', pitch: 1.08+this.random()*0.16 };
    }
    if (event.source === 'simulator' && event.action === 'chat_command' && event.label === 'Beğeni anonsu') return this.likes();
    if (event.source === 'simulator' && event.action === 'chat_command' && event.label === 'Espri yap') return this.chatter();
    if (event.source === 'simulator' && event.action === 'chat_command' && event.label === 'Fıkra anlat') return this.story();
    if (event.source === 'simulator' && event.action === 'chat_command' && event.label === 'Hediye anonsu') return this.support();
    if(event.action==='chat_command' || event.action==='chat_heavy') {
      const greeting=greetingKind(event.detail??event.label);
      const key=event.username.trim().toLocaleLowerCase('tr-TR');
      if(isWellbeingMessage(event.detail??event.label)) {
        // Separate from greeting cooldown: a viewer can answer "nasılsın?" immediately.
        if(now < (this.chatted.get(key)??-Infinity)+45)return null;
        this.chatted.set(key,now);
        if(this.chatted.size>1000)this.chatted.delete(this.chatted.keys().next().value!);
        const lines=[
          'Ben de iyiyim '+user+'! Klavye sağlam, moral yerinde. Refleksler biraz izinde yalnız!',
          'Ben de iyiyim '+user+', teşekkür ederim! Çayım sıcak, bilgisayarım daha sıcak. Aralarında yarış var!',
          'Ben de iyiyim '+user+'! Biraz yetenek eksiğim var ama onu da güzel muhabbetle kapatıyoruz!',
          'Ben de iyiyim '+user+'! Sandalyem bile bugün dik dur dedi. İlişkimiz biraz ciddi!',
          'Ben de iyiyim '+user+'! Fareyle aramız iyi, bazen dediğimi yapmıyor ama idare ediyoruz!',
          'Ben de iyiyim '+user+'! Kahve içtim, gözler açıldı. Oyun zekâsı hâlâ güncelleme bekliyor!',
          'Ben de iyiyim '+user+'! Siz gelince daha iyi oldum. Monitörle konuşmaktan kurtuldum!',
          'Ben de iyiyim '+user+', sağ ol! RGB ışıklar tam güçte. Keşke yeteneğe de ışık takabilsek!',
          'Ben de iyiyim '+user+'! Enerjim yüksek, taktiklerim gizli. O kadar gizli ki ben de bilmiyorum!',
          'Ben de iyiyim '+user+'! Eller klavyede, gönlümüz sohbette. Midem de bir tost bekliyor!',
        ];
        let index=Math.floor(this.random()*lines.length);
        if(index===this.previousWellbeing)index=(index+1)%lines.length;
        this.previousWellbeing=index;
        return {id:event.id,text:lines[index],kind:'chatter',pitch:1.1};
      }
      if(greeting && now >= (this.greeted.get(key)??-Infinity)+90) {
        this.greeted.set(key,now);
        if(this.greeted.size>1000)this.greeted.delete(this.greeted.keys().next().value!);
        const lines=greeting==='salam'
          ? ['Aleyküm selam '+user+'! Hoş geldin, sefalar getirdin!', 'Ve aleyküm selam '+user+'! Koltuğunu kap, oyun başında muhabbet bol!']
          : greeting==='morning' ? ['Günaydın '+user+'! Hoş geldin! Kahve hazır, klavye hazır, bir tek benim refleksler uyanmadı!']
          : greeting==='evening' ? ['İyi akşamlar '+user+'! Hoş geldin, keyifli oyunlar ve bol muhabbet var!']
          : ['Selam '+user+'! Hoş geldin, nasılsın?', 'Merhaba '+user+'! Hoş geldin! Klavyem kadar olmasa da seni görünce sevindim!', user+', hoş geldin! Çayını kap gel, birlikte takılalım!', 'Selamlar '+user+'! Koltuğunu ayırdım, muhabbete bekliyoruz!'];
        return {id:event.id,text:lines[Math.floor(this.random()*lines.length)],kind:'greeting',pitch:1.08};
      }
    }
    if (event.action === 'like_wave' && now >= this.nextLikeThanks) {
      const key=event.username.trim().replace(/^@+/,'').toLocaleLowerCase('tr-TR');
      if(this.thankedLikers.has(key))return null;
      this.thankedLikers.add(key);
      this.nextLikeThanks = now + 25;
      const lines = [
        user + ', beğenileri kaptım, teşekkürler! Parmaklar çalışıyor, moral yükseliyor!',
        user + ', sağ ol! Ekrana dokundukça benim havam değişiyor!',
        user + ', bu ne güzel destek! Beğeniler geldi, keyfim yerine geldi!',
        user + ', teşekkürler! Senin parmaklar benim reflekslerden hızlı çıktı!',
        user + ', beğeniler için sağ ol! Şu enerjiyi bilgisayara bağlasak elektrik faturası biter!',
        user + ', desteğini gördüm! Klavyeyi bırakıp alkışlayacağım şimdi!',
        user + ', teşekkür ederim! Beğeniler yağdı, ben yine havalara girdim!',
        user + ', ellerine sağlık! Ekran değil sanki davul çalıyorsun, ritim şahane!',
        user + ', sağ ol arkadaşım! Beğenileri görünce sandalyede iki santim yükseldim!',
        user + ', beğeniler şahane! Bu destekle yenilsem bile özgüvenim kazanır!',
        user + ', teşekkürler! Ekrana dokunan eller dert görmesin!',
        user + ', desteğe bak! Ben oynuyorum, tribünleri sen coşturuyorsun!',
      ];
      if (!this.likeThanksBag.length) this.likeThanksBag = lines.map((_, index) => index);
      let position = Math.floor(this.random() * this.likeThanksBag.length);
      if (this.likeThanksBag[position] === this.previousLikeThanks && this.likeThanksBag.length > 1) position = (position + 1) % this.likeThanksBag.length;
      const index = this.likeThanksBag.splice(position, 1)[0];
      this.previousLikeThanks = index;
      return { id: event.id, text: lines[index], kind: 'likes', pitch: 1.08 };
    }
    return null;
  }
}
