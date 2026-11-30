import { LeaderboardTicker } from './LeaderboardTicker';
import { SubscriberGoal } from './SubscriberGoal';
import type { GamerSnapshot } from '../game/GamerEngine';
import type { HarvestHudSnapshot, YouTubeLiveStatus } from '../types/game';

export function CombinedHud({farm,wide=false,youtube}:{farm:HarvestHudSnapshot;gamer:GamerSnapshot;wide?:boolean;youtube?:YouTubeLiveStatus}) {
  return <div className="pointer-events-none absolute inset-0 z-20">
    {wide&&<div className={wide?'absolute bottom-3 right-[1%] z-30 w-[26%]':'absolute bottom-8 right-1 z-30 w-[56%]'}><SubscriberGoal status={youtube}/></div>}
    <section aria-label="Konuşan oyuncu karakteri" className={wide?'absolute right-0 top-0 h-[42%] w-[28%] overflow-hidden border-b-2 border-l border-violet-400/60':'absolute inset-x-0 top-0 h-[32%] overflow-hidden border-b-2 border-violet-400/60'}>
    </section>
    <section aria-label="Tarla oyunu ve sıralama" className={wide?'absolute inset-0':'absolute inset-x-0 bottom-0 top-[32%]'}>
      <div className={wide?'absolute left-3 right-[29%] top-3':'absolute inset-x-1 top-1'}>
        <LeaderboardTicker entries={farm.leaderboard}/>
        <div className="mt-1 flex justify-end"><p className="rounded-lg border border-white/15 bg-slate-950/65 px-3 py-1.5 text-center text-[clamp(11px,1.5vh,16px)] font-bold text-white">Katıl yaz, tarlaya katıl!</p></div>
      </div>
    </section>
  </div>;
}
