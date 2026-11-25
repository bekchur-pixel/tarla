import { Crown, Heart, RotateCcw, Shield, Skull, Trophy } from 'lucide-react';
import type {
  GameHudSnapshot,
  RoastBanner,
  TikTokConnectionStatus,
  YouTubeMusicState,
} from '../types/game';
import { RoastFeed } from './RoastFeed';
import { TikTokGiftIcon } from './TikTokIcons';
import { YouTubeMiniPlayer } from './YouTubeMiniPlayer';

interface BroadcastHudProps {
  hud: GameHudSnapshot;
  connection: TikTokConnectionStatus;
  roasts: RoastBanner[];
  deathFlash: { id: string; username: string } | null;
  music: YouTubeMusicState;
  sfxVolume: number;
  sfxMuted: boolean;
  onSetSfxVolume: (volume: number) => void;
  onToggleSfxMute: () => void;
  onLoadMusic: (url: string) => boolean;
  onToggleMusicPlay: () => void;
  onReset: () => void;
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function BroadcastHud({
  hud,
  connection,
  roasts,
  deathFlash,
  music,
  sfxVolume,
  sfxMuted,
  onSetSfxVolume,
  onToggleSfxMute,
  onLoadMusic,
  onToggleMusicPlay,
  onReset,
}: BroadcastHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const goldPct = Math.max(0, Math.min(100, (hud.gold / Math.max(1, hud.goldGoal)) * 100));
  const reviveSec = Math.max(1, Math.ceil(hud.reviveCountdown));

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 p-2 flex flex-col gap-1">
      {/* Top Compact Row: Streamer HP/Stats + Live Status */}
      <div className="flex items-stretch justify-between gap-1.5">
        {/* Streamer Health & Gold Goal */}
        <div className="pointer-events-auto flex-1 min-w-0 bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-white tabular-nums">
            <span className="inline-flex items-center gap-1 whitespace-nowrap">
              <Heart className="w-3 h-3 text-rose-400 shrink-0" />
              <span>
                {hud.hp}/{hud.maxHp}
                {hud.shieldHp > 0 ? ` (+${hud.shieldHp})` : ''}
              </span>
            </span>
            <span className="font-mono text-amber-300 whitespace-nowrap">
              {hud.gold.toLocaleString('tr-TR')}/{hud.goldGoal.toLocaleString('tr-TR')} Altın
            </span>
          </div>

          <div className="mt-0.5 h-1.5 w-full bg-slate-800 rounded-md overflow-hidden border border-white/10">
            <div
              className={`h-full transition-all duration-150 ${
                hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <div className="mt-0.5 h-1 w-full bg-slate-800 rounded-sm overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${goldPct}%` }}
            />
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[10px] text-slate-300 tabular-nums leading-tight">
            <span className="font-semibold text-white">Sv.{hud.level}</span>
            <span aria-hidden="true">·</span>
            <span>{formatTime(hud.survivalSeconds)}</span>
            <span aria-hidden="true">·</span>
            <span>Rekor {formatTime(hud.bestSurvivalSeconds)}</span>
            {(hud.streamerWins > 0 || hud.chatWins > 0) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-300">Y:{hud.streamerWins}</span>
                <span className="text-rose-300">C:{hud.chatWins}</span>
              </>
            )}
          </div>
        </div>

        {/* Live Status & MVP */}
        <div className="pointer-events-auto shrink-0 max-w-[46%] bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg text-right flex flex-col justify-between">
          <div className="text-[10px] font-semibold text-slate-100 truncate">
            {connection.state === 'connected'
              ? `Canlı: @${connection.username}`
              : connection.state === 'connecting'
                ? `Bağlanıyor: @${connection.username}`
                : 'Simülatör Hazır'}
            {connection.state === 'connected' && connection.viewerCount > 0
              ? ` · ${connection.viewerCount}`
              : ''}
          </div>
          <div className="text-[10px] text-slate-300 tabular-nums whitespace-nowrap">
            {hud.totalLikes} beğeni · {hud.totalGifts} hediye · {hud.enemyCount} trol
          </div>
          {(hud.topTroll || hud.topSaver) && (
            <div className="pt-0.5 mt-0.5 border-t border-white/10 text-[9px] leading-tight tabular-nums flex items-center justify-end gap-2">
              {hud.topTroll && (
                <span className="text-rose-300 truncate">
                  <Skull className="w-2.5 h-2.5 inline mr-0.5 -mt-0.5" />
                  @{hud.topTroll.username}
                </span>
              )}
              {hud.topSaver && (
                <span className="text-emerald-300 truncate">
                  <Shield className="w-2.5 h-2.5 inline mr-0.5 -mt-0.5" />
                  @{hud.topSaver.username}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Ultra-Compact Top Action & Gift Hints (4 cols x 2 rows) */}
      <div className="pointer-events-auto bg-slate-950/90 border border-white/15 rounded-xl px-2.5 py-1.5 shadow-lg">
        <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-white/10">
          <span className="font-display text-[11px] font-extrabold tracking-tight text-amber-300 whitespace-nowrap">
            HEDİYE &amp; CHAT İPUÇLARI
          </span>
          <span className="text-[10px] font-medium text-slate-300 truncate">
            Chat (! yok): <strong className="text-white">trol</strong> · <strong className="text-orange-300">katıl</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-2 gap-y-0.5 text-[10px] leading-tight">
          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="rose" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Gül</span>
            </span>
            <span className="text-rose-300 shrink-0">15 Trol</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="heart" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Kalp</span>
            </span>
            <span className="text-emerald-300 shrink-0">%100 Can</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="surprise" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">5+ Jeton</span>
            </span>
            <span className="text-fuchsia-300 shrink-0">Rastgele</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="crown" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Taç (95+)</span>
            </span>
            <span className="text-rose-400 font-bold shrink-0">Boss</span>
          </div>

          <div className="flex items-center justify-between gap-1 min-w-0">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="like" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Beğen</span>
            </span>
            <span className="text-rose-300 shrink-0">Trol</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="follow" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Takip</span>
            </span>
            <span className="text-sky-300 shrink-0">+3 Trol</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <TikTokGiftIcon kind="warrior" className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">katıl</span>
            </span>
            <span className="text-orange-300 shrink-0">Robot</span>
          </div>
          <div className="flex items-center justify-between gap-1 min-w-0 sm:border-l sm:border-white/10 sm:pl-1.5">
            <span className="inline-flex items-center gap-1 min-w-0 font-semibold text-white">
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">Hedef</span>
            </span>
            <span className="text-amber-300 shrink-0">200.000</span>
          </div>
        </div>
      </div>

      {/* Slim Katıl Invite Strip directly under hints */}
      <div className="bg-slate-950/90 border border-orange-400/40 rounded-lg px-2.5 py-1 shadow-md flex items-center justify-between gap-2 text-[10px] leading-tight">
        <span className="inline-flex items-center gap-1.5 text-slate-100 truncate">
          <TikTokGiftIcon kind="warrior" className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            Takıl, sohbete <strong className="text-orange-300">katıl</strong> yaz, savaşçı robotunu yolla!
          </span>
        </span>
        <span className="text-slate-400 whitespace-nowrap shrink-0">
          Ölmeden tekrar yazılmaz
        </span>
      </div>

      {/* Slim Background YouTube Music Player directly under Katıl Strip */}
      <YouTubeMiniPlayer
        music={music}
        sfxVolume={sfxVolume}
        sfxMuted={sfxMuted}
        onSetSfxVolume={onSetSfxVolume}
        onToggleSfxMute={onToggleSfxMute}
        onLoadMusic={onLoadMusic}
        onToggleMusicPlay={onToggleMusicPlay}
      />

      {/* Prominent Death Flash Banner when a viewer's katıl robot falls */}
      {deathFlash && (
        <div
          key={deathFlash.id}
          className="mx-auto bg-rose-600/95 border border-rose-200/80 text-white rounded-lg px-3 py-1 shadow-lg text-xs font-extrabold tracking-wide animate-pop-in flex items-center gap-1.5"
        >
          <Skull className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          <span>@{deathFlash.username} öldü!</span>
        </div>
      )}

      {/* Active Effect Timers */}
      {hud.activeEffects.length > 0 && (
        <div className="bg-slate-950/90 border border-white/15 rounded-xl px-3 py-1.5 shadow-lg flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-xs tabular-nums">
          {hud.activeEffects.map((eff) => (
            <div key={eff.id} className="inline-flex items-center gap-1.5">
              <span
                className={
                  eff.kind === 'troll'
                    ? 'font-semibold text-rose-300'
                    : 'font-semibold text-emerald-300'
                }
              >
                {eff.label}
              </span>
              <span className="font-mono text-slate-300">{eff.remaining.toFixed(1)}s</span>
            </div>
          ))}
        </div>
      )}

      {/* Boss Bar */}
      {hud.bossActive && (
        <div className="mx-auto w-full max-w-md bg-slate-950/92 border border-rose-400/50 rounded-xl px-3.5 py-2 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold text-rose-200 tabular-nums mb-1">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Crown className="w-4 h-4 text-amber-300 shrink-0" />
              {hud.bossName}
            </span>
            <span>
              {hud.bossHp}/{hud.bossMaxHp}
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-800 rounded-md overflow-hidden border border-rose-400/30">
            <div
              className="h-full bg-rose-500 transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Comic Roast Toast Feed (Flows below hints/boss bar without overlapping) */}
      <RoastFeed banners={roasts} />

      {/* Round Win / Loss Banner Card */}
      {hud.isGameOver && (
        <div
          className={`pointer-events-auto mx-auto mt-4 bg-slate-950/95 border-2 rounded-2xl p-4 sm:p-5 text-center shadow-2xl max-w-xs sm:max-w-sm animate-pop-in ${
            hud.roundResult === 'win' ? 'border-amber-400/80' : 'border-rose-500/70'
          }`}
        >
          <h2
            className={`font-display text-lg sm:text-xl font-extrabold ${
              hud.roundResult === 'win' ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {hud.roundResult === 'win' ? 'Yayıncı Kazandı!' : 'Chat Yayıncıyı Yendi!'}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-300 tabular-nums">
            Altın: {hud.gold.toLocaleString('tr-TR')} / {hud.goldGoal.toLocaleString('tr-TR')} · Süre: {formatTime(hud.survivalSeconds)}
          </p>
          <div className="mt-2.5 px-3 py-2 rounded-xl bg-emerald-950/80 border border-emerald-400/40 text-xs font-bold text-emerald-200 tabular-nums">
            Yeni tur {reviveSec} sn içinde otomatik başlıyor...
          </div>
          {hud.roundResult !== 'win' && (
            <p className="mt-2 text-[11px] text-slate-400">
              Kalp atan izleyici canı %100 doldurup anında kaldırır!
            </p>
          )}
          <button
            type="button"
            onClick={onReset}
            className="mt-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Skoru Sıfırla
          </button>
        </div>
      )}
    </div>
  );
}
