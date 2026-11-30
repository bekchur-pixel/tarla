import { useState, type ComponentProps } from 'react';
import { MapPin, Trophy } from 'lucide-react';
import { cityColor, plate } from '../game/cities';
import type { CityRaceSnapshot } from '../game/cityRace';
import type { TikTokConnectionStatus } from '../types/game';
import { YouTubeMiniPlayer } from './YouTubeMiniPlayer';

export function CityHud({ hud, connection, ...player }: { hud: CityRaceSnapshot; connection: TikTokConnectionStatus } & ComponentProps<typeof YouTubeMiniPlayer>) {
  const [daily, setDaily] = useState(false);
  const standings = daily ? hud.daily : hud.cities;
  return (
    <>
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-1.5 p-2">
      <div className="rounded-2xl border border-cyan-300/40 bg-slate-950/95 p-2 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-base font-extrabold text-cyan-200"><MapPin className="h-5 w-5" /> Memleket Meydanı</h2>
          <span className="font-mono text-lg font-bold text-amber-300">{Math.floor(hud.seconds / 60)}:{String(hud.seconds % 60).padStart(2, '0')}</span>
        </div>
        {hud.phase === 'playing' && <p role="status" className="mt-1 truncate text-[10px] text-cyan-100/75">{hud.notice}</p>}
      </div>
      <div className="grid grid-cols-2 items-start gap-1.5" aria-label="Üst yayın istatistikleri">
        <div className="relative flex min-w-0 flex-col gap-1.5">
        <div className="rounded-xl border border-white/15 bg-slate-950/95 p-2 shadow-xl">
          <p className="text-xs font-bold text-fuchsia-200">⭐ Memleketin gururları</p>
          {hud.contributors.length ? hud.contributors.map((person, index) => <div key={person.username} className="mt-1 flex items-center justify-between gap-1 text-[11px]"><span className="flex min-w-0 items-center gap-1"><span className="shrink-0 text-slate-400">{index + 1}.</span><strong className="shrink-0 rounded px-1 font-mono text-slate-950" style={{ backgroundColor: cityColor(person.city) }} aria-label={`Desteklediği plaka ${plate(person.city)}`}>{plate(person.city)}</strong><span className="truncate text-slate-100">@{person.username}</span></span><span className="shrink-0 font-mono text-amber-200">{Math.floor(person.score)}</span></div>) : <p className="mt-2 text-xs text-slate-400">İlk plaka yorumunu bekliyoruz.</p>}
        </div>
      <div className="rounded-xl border border-fuchsia-400/40 bg-gradient-to-r from-fuchsia-950/95 to-cyan-950/95 px-2 py-1.5 text-center">
        <p className="text-xs font-extrabold text-white">Plakanı yaz, memleketini zirveye taşı!</p>
        <p className="mt-1 text-[10px] text-cyan-100">Plaka veya il adı yaz · Beğen, hızlan</p>
      </div>
       </div>
        <div className="rounded-xl border border-amber-300/30 bg-slate-950/95 p-2 shadow-xl">
          <div className="pointer-events-auto flex gap-1 border-b border-white/10 pb-1.5">
            <button type="button" onClick={() => setDaily(false)} className={`flex-1 rounded-md px-1 py-1 text-[11px] font-bold cursor-pointer ${!daily ? 'bg-amber-300 text-slate-950' : 'text-slate-300'}`}>Şehirler ligi</button>
            <button type="button" onClick={() => setDaily(true)} className={`flex-1 rounded-md px-1 py-1 text-[11px] font-bold cursor-pointer ${daily ? 'bg-cyan-300 text-slate-950' : 'text-slate-300'}`}>Günlük</button>
          </div>
          {standings.slice(0, 5).map((city, index) => <div key={city.code} className="mt-1.5 flex items-center justify-between gap-1 text-[11px]">
            <span className="flex min-w-0 items-center gap-1"><span className="w-3 shrink-0 text-slate-400">{index === 0 ? <Trophy className="h-3 w-3 text-amber-300" /> : index + 1}</span><strong className="rounded px-1 font-mono text-slate-950" style={{ backgroundColor: cityColor(city.code) }}>{plate(city.code)}</strong><span className="truncate text-white">{city.name}</span></span>
            <span className="font-mono font-bold text-amber-200">{Math.floor(city.score).toLocaleString('tr-TR')}</span>
          </div>)}
          {!standings.length && <p className="py-3 text-center text-xs text-slate-400">Şehirler burada yükselecek.</p>}
        </div>
      </div>
      {player.music.isPlaying && <YouTubeMiniPlayer {...player} />}


    </div>
    {(hud.phase === 'result' || (hud.round > 1 && hud.players === 0)) && (
      <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 px-4">
        <div role="status" className="w-full rounded-3xl border-2 border-amber-300 bg-slate-950/95 px-4 py-8 text-center shadow-2xl">
          <p className="text-4xl font-black uppercase text-amber-300">Tur bitti!</p>
          {hud.phase === 'result' && hud.winner && <p className="mt-3 text-xl font-extrabold text-white">Kazanan: {hud.winner}</p>}
          <p className="mt-5 text-3xl font-black text-cyan-200">Plakalarınızı yazın!</p>
          <p className="mt-3 text-sm text-slate-300">{hud.phase === 'result' ? 'Yeni tur ' + hud.seconds + ' saniye sonra başlıyor' : 'Yeni tur başladı, memleketine katıl!'}</p>
        </div>
      </div>
    )}
    </>
  );
}
