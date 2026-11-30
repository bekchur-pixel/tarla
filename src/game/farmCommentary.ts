export type FarmAction = 'tractor' | 'flock' | 'golden';
export const FARM_JOIN_LINE = 'Takip ederek ve katıl yazarak tarlayı sürebilirsiniz! Sohbete katıldıkça hızınız artar, farklı yorumlarla çarpanınızı üç kata kadar çıkarabilirsiniz!';
const lines: Record<FarmAction, string[]> = {
  tractor: [
    'Geldi gene deli traktör! Kenara çekilin, bunun ehliyeti kümesten galiba!',
    'Eyvah, deli traktör yine sahnede! Çarparsa yüz puan gider, karizma da yanında!',
    'Traktör geliyor! Fren yok, direksiyon var ama kullananla arası bozuk!',
    'Yol verin, deli traktör geldi! Bu arkadaş tarla sürmüyor, ortalığı karıştırıyor!',
    'Deli traktör yine kaçmış! Yüz puanı kaptırmayın, kaçın bakalım!',
  ],
  flock: [
    'Kümesin kapısını kim açık bıraktı? Tavuklar firarda! Her biri elli puan!',
    'Tavuklar kaçıyor arkadaşlar! Koşun, ellişer puan kanatlanıp gidiyor!',
    'Kümeste toplu firar! Tavuklar bizden hızlı çıktı, yakalayana elli puan!',
    'Olamaz, tavuklar yine mesaiyi bırakmış! Yakalayın şu tüylü kaçakları!',
    'Tavuk ekibi sahaya indi! Her biri başka yere gidiyor, elli puanı kaçırmayın!',
  ],
  golden: [
    'Altın tavuk geldi! Yakalayana bin puan! Ben olsam tarlayı bir dakika bırakırdım!',
    'Parlayan tavuğu gördünüz mü? Altın tavuk sahnede, bin puan koşuyor!',
    'Dikkat, altın tavuk kaçıyor! Yakalayan bin puanı cebine koyar!',
    'İşte beklenen misafir, altın tavuk! Bin puanlık fırsat, koşun bakalım!',
    'Altın tavuk yine geldi! Bu kadar değerli olup bu kadar hızlı kaçmak ayıp, bin puan var!',
  ],
};
export class FarmCommentary {
  private bags = new Map<FarmAction, number[]>();
  private previous = new Map<FarmAction, number>();
  constructor(private random: () => number = Math.random) {}
  next(action: FarmAction): string {
    let bag = this.bags.get(action);
    if (!bag?.length) { bag = lines[action].map((_, i) => i); this.bags.set(action, bag); }
    let position = Math.floor(this.random() * bag.length);
    if (bag[position] === this.previous.get(action) && bag.length > 1) position = (position + 1) % bag.length;
    const index = bag.splice(position, 1)[0];
    this.previous.set(action, index);
    return lines[action][index];
  }
}
