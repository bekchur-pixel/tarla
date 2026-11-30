import { useState, type FormEvent } from 'react';
import { Link2, Music2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { YouTubeMusicState } from '../types/game';

interface YouTubeMiniPlayerProps {
  music: YouTubeMusicState;
  sfxVolume: number;
  sfxMuted: boolean;
  onSetSfxVolume: (volume: number) => void;
  onToggleSfxMute: () => void;
  onLoadMusic: (url: string) => boolean;
  onToggleMusicPlay: () => void;
}

const EQ_BARS = [
  { height: 'h-3', delay: '0ms', duration: '680ms' },
  { height: 'h-3.5', delay: '140ms', duration: '560ms' },
  { height: 'h-2.5', delay: '260ms', duration: '740ms' },
  { height: 'h-3.5', delay: '90ms', duration: '610ms' },
  { height: 'h-3', delay: '210ms', duration: '690ms' },
];

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function YouTubeMiniPlayer({
  music,
  sfxVolume,
  sfxMuted,
  onSetSfxVolume,
  onToggleSfxMute,
  onLoadMusic,
  onToggleMusicPlay,
}: YouTubeMiniPlayerProps) {
  const [urlOpen, setUrlOpen] = useState(false);
  const [sfxOpen, setSfxOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState(music.sourceUrl);

  const musicPct =
    music.duration > 0 ? Math.min(100, Math.max(0, (music.currentTime / music.duration) * 100)) : 0;

  const handleQuickUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!urlDraft.trim()) return;
    if (onLoadMusic(urlDraft)) {
      setUrlOpen(false);
    }
  };

  return (
    <div className="pointer-events-auto relative bg-slate-950/90 border border-white/15 rounded-lg px-2.5 py-1 shadow-md overflow-hidden">
      <div className="flex items-center justify-between gap-2 text-[12px] leading-tight">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (music.hasSource) {
                onToggleMusicPlay();
              } else {
                setUrlDraft(music.sourceUrl);
                setUrlOpen((v) => !v);
                setSfxOpen(false);
              }
            }}
            className={`inline-flex items-center justify-center w-5 h-5 rounded-md border transition-colors shrink-0 cursor-pointer ${
              music.isPlaying
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
                : music.hasSource
                  ? 'bg-slate-800 border-white/15 text-slate-200 hover:bg-slate-700'
                  : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
            }`}
            aria-label={music.isPlaying ? 'Müziği Duraklat' : 'Müziği Çal'}
            title={music.hasSource ? (music.isPlaying ? 'Duraklat' : 'Çal') : 'YouTube Müzik Ekle'}
          >
            {music.isPlaying ? (
              <Pause className="w-2.5 h-2.5 fill-current" />
            ) : (
              <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
            )}
          </button>

          {/* Light Audio Equalizer Graphic */}
          <div className="flex items-end gap-[2px] h-3.5 px-0.5 shrink-0" aria-hidden="true">
            {EQ_BARS.map((bar, idx) => (
              <span
                key={idx}
                className={`w-[2px] rounded-full transition-colors ${bar.height} ${
                  music.isPlaying
                    ? idx % 2 === 0
                      ? 'bg-emerald-400 animate-eq-bar'
                      : 'bg-sky-400 animate-eq-bar'
                    : 'bg-slate-600 scale-y-[0.28] origin-bottom'
                }`}
                style={
                  music.isPlaying
                    ? {
                        animationDelay: bar.delay,
                        animationDuration: bar.duration,
                      }
                    : undefined
                }
              />
            ))}
          </div>

          <span
            className={`truncate ${
              music.error
                ? 'text-rose-300'
                : music.needsInteraction
                  ? 'text-amber-300 font-semibold'
                  : music.hasSource
                    ? 'text-slate-100 font-medium'
                    : 'text-slate-400'
            }`}
          >
            {music.error
              ? music.error
              : music.needsInteraction
                ? 'Ses izni için sağ alttaki oynat tuşuna tıkla'
                : music.hasSource
                  ? music.isBuffering && !music.isPlaying
                    ? `Yükleniyor: ${music.title}`
                    : music.title
                  : 'Arka plan müziği yok · YouTube linki ekle'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {music.hasSource && music.duration > 0 && (
            <span className="font-mono text-[11px] text-slate-400 tabular-nums mr-0.5">
              {formatTime(music.currentTime)}/{formatTime(music.duration)}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setSfxOpen((v) => !v);
              setUrlOpen(false);
            }}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              sfxOpen
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : sfxMuted || sfxVolume === 0
                  ? 'bg-rose-950/60 border-rose-400/40 text-rose-300'
                  : 'bg-slate-900 hover:bg-slate-800 border-white/10 text-slate-300 hover:text-white'
            }`}
            title="Oyun Ses Seviyesi"
          >
            {sfxMuted || sfxVolume === 0 ? (
              <VolumeX className="w-2.5 h-2.5 shrink-0" />
            ) : (
              <Volume2 className="w-2.5 h-2.5 text-amber-300 shrink-0" />
            )}
            <span>{sfxMuted ? 'Kapalı' : `%${sfxVolume}`}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setUrlDraft(music.sourceUrl);
              setUrlOpen((v) => !v);
              setSfxOpen(false);
            }}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="YouTube Adresi Gir"
          >
            {urlOpen ? (
              <X className="w-2.5 h-2.5" />
            ) : (
              <>
                <Link2 className="w-2.5 h-2.5 text-sky-300" />
                <span>{music.hasSource ? 'Değiştir' : 'URL'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {sfxOpen && (
        <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center gap-2 text-[12px]">
          <button
            type="button"
            onClick={onToggleSfxMute}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {sfxMuted ? (
              <VolumeX className="w-3 h-3 text-rose-300" />
            ) : (
              <Volume2 className="w-3 h-3 text-amber-300" />
            )}
            <span>Oyun Sesi</span>
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={sfxMuted ? 0 : sfxVolume}
            onChange={(e) => onSetSfxVolume(Number(e.target.value))}
            className="flex-1 min-w-0 accent-amber-400 cursor-pointer"
            aria-label="Oyun Ses Seviyesi"
          />
          <span className="font-mono text-[11px] text-amber-300 tabular-nums w-7 text-right shrink-0">
            %{sfxMuted ? 0 : sfxVolume}
          </span>
        </div>
      )}

      {urlOpen && (
        <form onSubmit={handleQuickUrlSubmit} className="mt-1.5 flex items-center gap-1.5">
          <div className="flex-1 min-w-0 flex items-center gap-1 bg-slate-900 border border-white/15 rounded-md px-2 py-1">
            <Music2 className="w-3 h-3 text-rose-400 shrink-0" />
            <input
              type="text"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://youtube.com/watch?v=..."
              className="w-full bg-transparent text-[12px] text-white placeholder:text-slate-500 focus:outline-none"
              autoFocus
            />
          </div>
          <button
            type="submit"
            disabled={!urlDraft.trim()}
            className="px-2.5 py-1 rounded-md bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 text-[12px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Çal
          </button>
        </form>
      )}

      {music.hasSource && music.duration > 0 && (
        <div className="absolute inset-x-0 bottom-0 h-[1.5px] bg-slate-800/80">
          <div
            className="h-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${musicPct}%` }}
          />
        </div>
      )}
    </div>
  );
}
