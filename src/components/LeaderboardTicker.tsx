import type { HarvestLeaderboardEntry } from '../types/game';
export function LeaderboardTicker({entries}:{entries:HarvestLeaderboardEntry[]}){
  const leaders=entries.slice(0,10);
  const row=(duplicate:boolean)=><div aria-hidden={duplicate||undefined} className="flex shrink-0 items-center gap-3 pr-3">
    {leaders.map((entry,index)=><div key={index} className="grid w-[260px] shrink-0 grid-cols-[20px_16px_minmax(0,1fr)_60px_30px] items-center gap-1 whitespace-nowrap text-[clamp(10px,1.4vh,15px)] text-white">
      <b className="text-amber-200">{index+1}.</b>
      {entry.avatarUrl?<img src={`/api/avatar-proxy?url=${encodeURIComponent(entry.avatarUrl)}`} alt="" className="h-4 w-4 rounded-full object-cover"/>:<span className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold" style={{backgroundColor:entry.color}}>{entry.username.slice(0,1).toLocaleUpperCase('tr-TR')}</span>}
      <span title={'@'+entry.username} className="min-w-0 truncate font-extrabold">@{entry.username}</span>
      <strong title={entry.score.toLocaleString('tr-TR')} className="truncate text-right font-mono tabular-nums text-amber-100">{entry.score.toLocaleString('tr-TR')}</strong>
      <span className="text-right font-bold tabular-nums text-cyan-200">×{entry.speedMultiplier}</span>
    </div>)}
  </div>;
  return <div aria-label="Kayan oyuncu sıralaması" className="overflow-hidden rounded-lg border border-white/15 bg-slate-950/55 px-2 py-1.5">
    {leaders.length?<div className="leaderboard-ticker flex w-max" style={{animationDuration:Math.max(22,leaders.length*5)+'s'}}>{row(false)}{row(true)}</div>:<p className="whitespace-nowrap text-xs font-bold text-white">Tarla hazır · İlk çiftçi bekleniyor</p>}
  </div>;
}
