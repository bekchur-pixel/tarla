import { Trophy, Wheat } from 'lucide-react';
import type {
  HarvestHudSnapshot,
  RoastBanner,
  TikTokConnectionStatus,
  YouTubeMusicState,
} from '../types/game';
import { RoastFeed } from './RoastFeed';
import { TikTokGiftIcon } from './TikTokIcons';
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
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2 flex flex-col gap-1">
      {/* Top Stats Row */}
      <div className="flex items-stretch justify-between gap-1.5">
        <div className="pointer-events-auto flex-1 min-w-0 bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-white tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
              <Wheat className="w-3.5 h-3.5 shrink-0" />
              <span>Tarla Sürme</span>
            </span>
            <span className="font-mono text-amber-300 whitespace-nowrap">
              {hud.totalWheatHarvested.toLocaleString('tr-TR')} Buğday
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[10px] text-slate-300 tabular-nums leading-tight">
            <span className="font-semibold text-white">{hud.farmerCount} Çiftçi</span>
            <span aria-hidden="true">·</span>
            <span>Tarla %{hud.ripeRatioPct}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTime(hud.elapsedSeconds)}</span>
          </div>
        </div>

        <div className="pointer-events-auto shrink-0 max-w-[46%] bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg text-right flex flex-col justify-between">
          <div className="text-[10px] font-semibold text-slate-100 truncate">
            {connection.state === 'connected'
              ? `Canlı: @${connection.username}`
              : connection.state === 'connecting'
                ? `Bağlanıyor: @${connection.username}`
                : 'Tarla Hazır'}
          </div>
          <div className="text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
            {hud.totalRoses} gül · {hud.totalLikes} beğeni
          </div>
        </div>
      </div>

      {/* Compact Hints Row (Only katıl, Beğen, Gül) */}
      <div className="pointer-events-auto bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg">
        <div className="grid grid-cols-3 gap-1.5 text-[10px] leading-tight">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="warrior" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">katıl</span>
            </span>
            <span className="text-amber-300 shrink-0">Orakla Gir</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 border-l border-white/10 pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="like" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Beğen</span>
            </span>
            <span className="text-sky-300 shrink-0">Hızlan</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 border-l border-white/10 pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="rose" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Gül</span>
            </span>
            <span className="text-rose-300 shrink-0">Süper Hız+Puan</span>
          </div>
        </div>
      </div>

      {/* Slim Katıl Invite Strip */}
      <div className="bg-slate-950/90 border border-amber-400/40 rounded-lg px-2.5 py-1 shadow-md flex items-center justify-between gap-2 text-[10px] leading-tight">
        <span className="inline-flex items-center gap-1.5 text-slate-100 truncate">
          <Wheat className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">
            Sohbete <strong className="text-amber-300">katıl</strong> yaz, orağınla buğday biç!
          </span>
        </span>
        <span className="text-rose-300 font-semibold whitespace-nowrap shrink-0">
          Gül = Hız &amp; Puan
        </span>
      </div>

      {/* Slim YouTube Music Player */}
      <YouTubeMiniPlayer
        music={music}
        sfxVolume={sfxVolume}
        sfxMuted={sfxMuted}
        onSetSfxVolume={onSetSfxVolume}
        onToggleSfxMute={onToggleSfxMute}
        onLoadMusic={onLoadMusic}
        onToggleMusicPlay={onToggleMusicPlay}
      />

      {/* Compact Live Leaderboard Card */}
      {hud.leaderboard.length > 0 && (
        <div className="pointer-events-auto self-end w-[min(220px,62%)] bg-slate-950/90 border border-amber-400/35 rounded-xl px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between gap-1.5 pb-1 mb-1 border-b border-white/10 text-[10px] font-bold text-amber-300">
            <span className="inline-flex items-center gap-1">
              <Trophy className="w-3 h-3 shrink-0" />
              LİDERLİK TABLOSU
            </span>
            <span className="text-[9px] text-slate-400 font-normal">Hasat Puanı</span>
          </div>

          <div className="flex flex-col gap-1">
            {hud.leaderboard.slice(0, 5).map((entry, idx) => (
              <div
                key={entry.username}
                className="flex items-center justify-between gap-1.5 text-[10px] leading-tight tabular-nums"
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
                    <span className="text-[9px] font-mono text-rose-300">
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
      )}

      {/* Roast / Event Toast Feed */}
      <RoastFeed banners={roasts} />
    </div>
  );
}
