import { useFarmWelcome } from './useFarmWelcome';
import { Trophy, Wheat } from 'lucide-react';
import type {
  HarvestHudSnapshot,
  RoastBanner,
  TikTokConnectionStatus,
  YouTubeMusicState,
} from '../types/game';
import { RoastFeed } from './RoastFeed';
import { FarmEvents } from './FarmEvents';
import { YouTubeMiniPlayer } from './YouTubeMiniPlayer';

interface HarvestHudProps {
  hud: HarvestHudSnapshot;
  connection: TikTokConnectionStatus;
  roasts: RoastBanner[];
  music: YouTubeMusicState;
  sfxVolume: number;
  sfxMuted: boolean;
  onSetSfxVolume: (volume: number) => void;
  onToggleSfxMute: () => void;
  onLoadMusic: (url: string) => boolean;
  onToggleMusicPlay: () => void;
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HarvestHud({
  hud,
  connection,
  roasts,
  music,
  sfxVolume,
  sfxMuted,
  onSetSfxVolume,
  onToggleSfxMute,
  onLoadMusic,
  onToggleMusicPlay,
}: HarvestHudProps) {
  useFarmWelcome(sfxMuted, sfxVolume);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2 flex flex-col gap-1">
      {/* Top Stats Row */}
      <div className="flex items-stretch justify-between gap-1.5">
        <div className="pointer-events-auto flex-1 min-w-0 bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-white tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
              <Wheat className="w-3.5 h-3.5 shrink-0" />
              <span>Tarla Sürme</span>
            </span>
            <span className="font-mono text-amber-300 whitespace-nowrap">
              {hud.totalWheatHarvested.toLocaleString('tr-TR')} Buğday
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12px] text-slate-300 tabular-nums leading-tight">
            <span className="font-semibold text-white">{hud.farmerCount} Çiftçi</span>
            <span aria-hidden="true">·</span>
            <span>Tarla %{hud.ripeRatioPct}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTime(hud.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="pointer-events-auto shrink-0 max-w-[46%] bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg text-right flex flex-col justify-between">
          <div className="text-[12px] font-semibold text-slate-100 truncate">
            {connection.state === 'connected'
              ? `Canlı: @${connection.username}`
              : connection.state === 'connecting'
                ? `Bağlanıyor: @${connection.username}`
                : 'Tarla Hazır'}
          </div>
          <div className="text-[12px] text-slate-300 tabular-nums whitespace-nowrap">
            {hud.totalLikes} beğeni
          </div>
        </div>
      </div>

      <FarmEvents chicken={hud.chicken} tractor={hud.tractor} flock={hud.flock} />

      {/* Slim YouTube Music Player */}
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-xl border border-fuchsia-400/50 bg-gradient-to-r from-fuchsia-950/95 via-slate-950/95 to-cyan-950/95 px-3 py-2 text-center shadow-lg">
        <Wheat className="h-5 w-5 shrink-0 text-fuchsia-300" />
        <span className="text-base font-extrabold tracking-wide text-white">Katıl yaz, tarlayı sür</span>
        <span className="text-xs font-semibold text-cyan-200">Beğen, hızlan</span>
      </div>
      {music.isPlaying && <YouTubeMiniPlayer
        music={music}
        sfxVolume={sfxVolume}
        sfxMuted={sfxMuted}
        onSetSfxVolume={onSetSfxVolume}
        onToggleSfxMute={onToggleSfxMute}
        onLoadMusic={onLoadMusic}
        onToggleMusicPlay={onToggleMusicPlay}
      />}

      {/* Compact Live Leaderboard Card */}
      {hud.leaderboard.length > 0 && (
        <div className="flex items-start gap-2">
        <div className="pointer-events-auto ml-auto w-[min(220px,62%)] bg-slate-950/90 border border-amber-400/35 rounded-xl px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between gap-1.5 pb-1 mb-1 border-b border-white/10 text-[12px] font-bold text-amber-300">
            <span className="inline-flex items-center gap-1">
              <Trophy className="w-3 h-3 shrink-0" />
              LİDERLİK TABLOSU
            </span>
            <span className="text-[11px] text-slate-400 font-normal">Hasat Puanı</span>
          </div>

          <div className="flex flex-col gap-1">
            {hud.leaderboard.slice(0, 10).map((entry, idx) => (
              <div
                key={entry.username}
                className="flex items-center justify-between gap-1.5 text-[12px] leading-tight tabular-nums"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-3.5 text-center font-mono font-bold shrink-0 ${
                      idx === 0
                        ? 'text-amber-300'
                        : idx === 1
                          ? 'text-slate-200'
                          : idx === 2
                            ? 'text-orange-300'
                            : 'text-slate-400'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  {entry.avatarUrl ? (
                    <img
                      src={`/api/avatar-proxy?url=${encodeURIComponent(entry.avatarUrl)}`}
                      alt=""
                      className="w-4 h-4 rounded-full object-cover border shrink-0"
                      style={{ borderColor: entry.color }}
                    />
                  ) : (
                    <span
                      className="w-4 h-4 rounded-full text-[8px] font-bold text-white inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: entry.color }}
                    >
                      {(entry.username[0] || '?').toUpperCase()}
                    </span>
                  )}
                  <span className="truncate text-slate-100 font-medium">
                    @{entry.username}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {entry.speedMultiplier > 1.1 && (
                    <span className="text-[11px] font-mono text-rose-300">
                      x{entry.speedMultiplier}
                    </span>
                  )}
                  <span className="font-mono font-bold text-amber-300">
                    {entry.score.toLocaleString('tr-TR')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      )}

      {/* Roast / Event Toast Feed */}
      <RoastFeed banners={roasts} />
    </div>
  );
}
