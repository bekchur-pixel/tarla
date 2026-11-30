import { CombinedSimulator } from './CombinedSimulator';
import { YouTubeLivePanel } from './YouTubeLivePanel';
import { GamerSimulator } from './GamerSimulator';
import { SIMULATED_NAMES } from '../game/simulatedNames';
import { FARM_ANNOUNCEMENTS } from './useFarmWelcome';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Bot,
  ChevronLeft,
  MessageSquare,
  MonitorSmartphone,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Swords,
  Volume2,
  VolumeX,
  Wheat,
} from 'lucide-react';
import type {
  ActionType,
  GameMode,
  GameSettings,
  TikTokConnectionStatus,
  YouTubeMusicState,
  YouTubeLiveStatus,
} from '../types/game';
import { TikTokGiftIcon } from './TikTokIcons';
import { CitySimulator } from './CitySimulator';

interface ControlDockProps {
  onBroadcastFullscreen:()=>void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  gameMode: GameMode;
  onSwitchGameMode: (mode: GameMode) => void;
  connection: TikTokConnectionStatus;
  youtube:YouTubeLiveStatus;
  settings: GameSettings;
  music: YouTubeMusicState;
  onLoadMusic: (url: string) => boolean;
  onToggleMusicPlay: () => void;
  onStopMusic: () => void;
  onSetMusicVolume: (volume: number) => void;
  onToggleMusicLoop: () => void;
  onConnectTikTok: (username: string) => Promise<void>;
  onDisconnectTikTok: () => Promise<void>;
  onSimulate: (
    action: ActionType,
    label: string,
    username?: string,
    amount?: number,
  ) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetGame: () => void;
  onStartChicken: () => void;
  onStartTractor: () => void;
  onStartFlock: () => void;
}

const FAKE_VIEWERS = SIMULATED_NAMES;

function randomViewer(): string {
  return FAKE_VIEWERS[Math.floor(Math.random() * FAKE_VIEWERS.length)];
}

export function ControlDock({
  onBroadcastFullscreen,
  collapsed,
  onToggleCollapse,
  gameMode,
  onSwitchGameMode,
  connection,
  youtube,
  settings,
  music,
  onLoadMusic,
  onToggleMusicPlay,
  onStopMusic,
  onSetMusicVolume,
  onToggleMusicLoop,
  onConnectTikTok,
  onDisconnectTikTok,
  onSimulate,
  onUpdateSettings,
  onResetGame,
  onStartChicken,
  onStartTractor,
  onStartFlock,
}: ControlDockProps) {
  const [tab, setTab] = useState<'sim' | 'tiktok' | 'youtube' | 'music'>('sim');
  const [usernameInput, setUsernameInput] = useState(connection.username || '');
  const [musicUrlInput, setMusicUrlInput] = useState(music.sourceUrl || '');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMusicUrlInput(music.sourceUrl || '');
  }, [music.sourceUrl]);

  const handleConnectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!usernameInput.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onConnectTikTok(usernameInput.trim());
    } finally {
      setSubmitting(false);
    }
  };

  const handleMusicSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!musicUrlInput.trim()) return;
    onLoadMusic(musicUrlInput);
  };

  if (collapsed) return null;

  return (
    <div className="pointer-events-none fixed left-3 top-1/2 -translate-y-1/2 z-30 w-[min(316px,calc(100vw-24px))] max-h-[94vh] flex flex-col items-stretch">
      {/* Hide Handle */}
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/92 hover:bg-slate-900 text-slate-100 border border-white/15 text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5 text-amber-300" />
          Kontrolleri Gizle (H)
        </button>
      </div>

      {/* Main Left Sidebar Surface (Solid/Alpha, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-auto w-full max-h-[calc(94vh-40px)] overflow-y-auto bg-slate-950/92 border border-white/15 rounded-2xl p-2.5 shadow-2xl flex flex-col gap-2.5">
        {/* Game Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => onSwitchGameMode('arena')}
            className={`px-2 py-1.5 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              gameMode === 'arena'
                ? 'bg-rose-500 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5 shrink-0" />
            Arena Modu
          </button>
          <button
            type="button"
            onClick={() => onSwitchGameMode('harvest')}
            className={`px-2 py-1.5 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
              gameMode === 'harvest'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Wheat className="w-3.5 h-3.5 shrink-0" />
            Tarla Sürme
          </button>
          <button type="button" onClick={() => onSwitchGameMode('city')} className={`col-span-2 rounded-lg px-2 py-2 text-xs font-bold cursor-pointer ${gameMode === 'city' ? 'bg-cyan-300 text-slate-950' : 'bg-slate-800 text-cyan-200 hover:bg-slate-700'}`}>📍 Memleket Meydanı</button>
          <button type="button" onClick={() => onSwitchGameMode('gamer')} className={'col-span-2 rounded-lg px-2 py-2 text-xs font-bold cursor-pointer ' + (gameMode === 'gamer' ? 'bg-violet-500 text-white' : 'bg-slate-800 text-violet-200 hover:bg-slate-700')}>🎮 Oyuncu Karakteri</button>
          <button type="button" onClick={() => {onUpdateSettings({gamerLayout:'full'});onSwitchGameMode('gamer_v2');}} className={'col-span-2 rounded-lg px-2 py-2 text-xs font-bold cursor-pointer ' + (gameMode === 'gamer_v2' ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-cyan-100 hover:bg-slate-700')}>Karakter V2 · Yayıncı</button>
          <button type="button" onClick={()=>{onUpdateSettings({combinedLayout:'vertical'});onSwitchGameMode('combined');}} className={'col-span-2 rounded-lg px-2 py-2 text-xs font-bold cursor-pointer '+(gameMode==='combined'?'bg-gradient-to-r from-violet-600 to-amber-600 text-white':'bg-slate-800 text-amber-100')}>🎮🌾 Karakter + Tarla · Dikey</button>
          <button type="button" onClick={()=>{onUpdateSettings({combinedLayout:'vertical'});onSwitchGameMode('combined_v2');}} className={'col-span-2 rounded-lg px-2 py-2 text-xs font-bold cursor-pointer '+(gameMode==='combined_v2'?'bg-gradient-to-r from-cyan-600 to-emerald-600 text-white':'bg-slate-800 text-cyan-100 hover:bg-slate-700')}>Karakter + Tarla V2 · Dikey</button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-white/10">
          <button type="button" onClick={()=>{setTab('youtube');onUpdateSettings({combinedLayout:'wide'});onSwitchGameMode('combined');}} className={'cursor-pointer rounded-lg px-1.5 py-1.5 text-[11px] font-bold '+(tab==='youtube'?'bg-red-600 text-white':'text-red-300')}>YouTube Live</button>
          <button
            type="button"
            onClick={() => setTab('sim')}
            className={`px-1.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'sim'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Simülatör
          </button>
          <button
            type="button"
            onClick={() => {setTab('tiktok');if((gameMode==='combined'||gameMode==='combined_v2'))onUpdateSettings({combinedLayout:'vertical'});}}
            className={`px-1.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'tiktok'
                ? 'bg-sky-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            TikTok Live
          </button>
          <button
            type="button"
            onClick={() => setTab('music')}
            className={`px-1.5 py-1.5 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1 ${
              tab === 'music'
                ? 'bg-emerald-400 text-slate-950'
                : music.isPlaying
                  ? 'text-emerald-300 hover:text-white'
                  : 'text-slate-300 hover:text-white'
            }`}
          >
            <Music2 className="w-3 h-3 shrink-0" />
            Müzik
          </button>
        </div>

        {/* Quick Utility Controls */}
        <div className="grid grid-cols-2 gap-1.5 pb-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => onUpdateSettings((gameMode === 'gamer' || gameMode === 'gamer_v2') ? { gamerAutoLikes: settings.gamerAutoLikes === false } : { autoPilot: !settings.autoPilot })}
            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.autoPilot
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
            }`}
            title={(gameMode === 'gamer' || gameMode === 'gamer_v2') ? 'Otomatik beğeni çağrısını aç/kapat' : 'Açıkken yayıncı otomatik kaçar; WASD veya tıklama her zaman çalışır'}
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            {(gameMode === 'gamer' || gameMode === 'gamer_v2') ? (settings.gamerAutoLikes === false ? 'Beğeni Çağrısı Kapalı' : 'Beğeni Çağrısı Açık') : settings.autoPilot ? 'Oto-Kaçış' : 'Manuel (WASD)'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings((gameMode === 'combined' || gameMode === 'combined_v2') ? {combinedLayout:settings.combinedLayout==='wide'?'vertical':'wide'} : (gameMode === 'gamer' || gameMode === 'gamer_v2') ? { gamerLayout: settings.gamerLayout === 'full' ? 'half' : 'full' } : { tiktokVerticalFrame: !settings.tiktokVerticalFrame })
            }
            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.tiktokVerticalFrame
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" />
            {(gameMode === 'combined' || gameMode === 'combined_v2') ? settings.combinedLayout==='wide'?'16:9 YouTube Yayını':'9:16 Birleşik Yayın' : (gameMode === 'gamer' || gameMode === 'gamer_v2') ? settings.gamerLayout === 'full' ? '16:9 Tam Yayın' : settings.gamerLayout === 'side' ? 'Yan Yarım' : 'Üst / Alt Yarım' : settings.tiktokVerticalFrame ? '9:16 Dikey' : '16:9 Geniş'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                muted: !settings.muted,
                sfxVolume: settings.muted && settings.sfxVolume === 0 ? 60 : settings.sfxVolume,
              })
            }
            className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 border border-white/15 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={settings.muted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {settings.muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                Ses Kapalı
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                Ses Açık
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onResetGame}
            className="inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-900 border border-white/15 text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
            Sıfırla
          </button>
        </div>

        {(gameMode==='combined'||gameMode==='combined_v2')&&settings.combinedLayout==='wide'&&<button onClick={onBroadcastFullscreen} className="mb-2 w-full cursor-pointer rounded-xl bg-red-600 px-3 py-2 text-sm font-bold text-white">Yayın ekranını tam ekran yap</button>}
        {/* Tab Content */}
        {tab === 'sim' ? (
          (gameMode === 'combined' || gameMode === 'combined_v2') ? <CombinedSimulator settings={settings} onUpdateSettings={onUpdateSettings} onSimulate={onSimulate} onStartChicken={onStartChicken} onStartTractor={onStartTractor} onStartFlock={onStartFlock} v2={gameMode==='combined_v2'}/> : (gameMode === 'gamer' || gameMode === 'gamer_v2') ? <GamerSimulator onSimulate={onSimulate} settings={settings} onUpdateSettings={onUpdateSettings} v2={gameMode==='gamer_v2'} /> : gameMode === 'city' ? <CitySimulator onSimulate={onSimulate} /> : gameMode === 'harvest' ? (
            <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-1.5" aria-label="Manuel anonslar">
                  {Object.entries(FARM_ANNOUNCEMENTS).map(([key, announcement]) => <button key={key} type="button" onClick={() => window.dispatchEvent(new CustomEvent('farm-announcement', { detail: key }))} className="rounded-lg border border-cyan-300/50 bg-cyan-950 px-2 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-900 cursor-pointer">📣 {announcement.label}</button>)}
                </div>
                <button type="button" onClick={() => onSimulate('random_gift', 'Rosa', randomViewer(), 1)} className="cursor-pointer rounded-lg bg-rose-800 px-3 py-2 text-sm font-bold text-white">Rosa gönder · 6x hız</button>
                <button type="button" onClick={() => onSimulate('random_gift', 'Çay', randomViewer(), 1)} className="rounded-lg border border-amber-200/60 bg-amber-950 px-3 py-2 text-sm font-bold text-amber-100 cursor-pointer">🍵 Çay gönder · 10x hız</button>
                <button type="button" onClick={onStartFlock} className="rounded-lg border border-orange-200/60 bg-orange-100 px-3 py-2 text-sm font-bold text-orange-950 cursor-pointer">🐔 Tavuk Sürüsünü Kaçır (+50)</button>
                <button type="button" onClick={onStartChicken} className="rounded-lg border border-amber-300/60 bg-amber-400 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer">🐔 Altın Tavuğu Başlat</button>
                <button type="button" onClick={onStartTractor} className="rounded-lg border border-orange-300/60 bg-orange-500 px-3 py-2 text-sm font-bold text-white hover:bg-orange-400 cursor-pointer">🚜 Deli Traktörü Başlat</button>
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  Tarla Sürme Test Komutları
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSimulate(
                        'chat_heavy',
                        'Chat: katıl (Çiftçi)',
                        `${randomViewer()}_${Math.floor(10 + Math.random() * 89)}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-amber-950/80 hover:bg-amber-900 text-amber-100 border border-amber-400/40 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <TikTokGiftIcon kind="warrior" className="w-3.5 h-3.5 shrink-0" />
                    Chat: katıl
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSimulate('like_wave', 'Beğeni +20 (Hızlan)', randomViewer(), 20)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-sky-950/80 hover:bg-sky-900 text-sky-100 border border-sky-400/35 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <TikTokGiftIcon kind="like" className="w-3.5 h-3.5 shrink-0" />
                    Beğeni +20
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSimulate('troll_army', 'Gül x1 (Hız + Puan)', randomViewer(), 1)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-100 border border-rose-500/35 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <TikTokGiftIcon kind="rose" className="w-3.5 h-3.5 shrink-0" />
                    Gül x1 (Turbo)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSimulate('troll_army', 'Gül x5 (Süper Turbo)', randomViewer(), 5)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <TikTokGiftIcon kind="rose" className="w-3.5 h-3.5 shrink-0" />
                    Gül x5 (Süper)
                  </button>
                </div>
              </div>

              <div className="text-[11px] leading-relaxed text-slate-300 bg-slate-900/70 border border-white/10 rounded-xl p-2.5">
                İzleyiciler sohbete <strong className="text-amber-300">katıl</strong> yazarak orakla tarlaya girer. Sadece <strong className="text-sky-300">Beğeni</strong> ve <strong className="text-rose-300">Gül</strong> hediyesi hız &amp; puan verir.
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* Section 1: Spawns & Chat Commands */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Trol, Dalga & Chat
                </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('like_wave', 'Beğeni Dalgası x20', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="like" className="w-3.5 h-3.5 shrink-0" />
                  Beğeni +20
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('follow_drop', 'Takipçi (+3 Trol)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 border border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="follow" className="w-3.5 h-3.5 shrink-0" />
                  Takip (+3 Trol)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('troll_army', 'Gül (15 Trol Ordusu)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-100 border border-rose-500/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="rose" className="w-3.5 h-3.5 shrink-0" />
                  Gül · 15 Trol
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('random_gift', '5+ Jeton (Rastgele Aksiyon)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-fuchsia-950/80 hover:bg-fuchsia-900 text-fuchsia-100 border border-fuchsia-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="surprise" className="w-3.5 h-3.5 shrink-0" />
                  5+ Jeton Rastgele
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('chat_troll', 'Chat: trol (2 Trol)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-950/80 hover:bg-amber-900 text-amber-100 border border-amber-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  Chat: trol (2)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('chat_heavy', 'Chat: katıl (Savaşçı Robot)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-950/80 hover:bg-orange-900 text-orange-100 border border-orange-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="warrior" className="w-3.5 h-3.5 shrink-0" />
                  Chat: katıl
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('mega_boss', 'Taç (Kral Kebapçı Boss)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="crown" className="w-3.5 h-3.5 shrink-0" />
                  Taç · Boss
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('chat_command', 'Chat Mesajı', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  Chat Balonu
                </button>
              </div>
            </div>

            {/* Section 2: All Individual Effects */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Tüm Efektler (Tekil Komutlar)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('freeze', 'Buz Küpü (Dondur)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-100 border border-cyan-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="icecream" className="w-3.5 h-3.5 shrink-0" />
                  Buz (Dondur)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('dance_curse', 'Zorla Dans Laneti', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-pink-950/80 hover:bg-pink-900 text-pink-100 border border-pink-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="disco" className="w-3.5 h-3.5 shrink-0" />
                  Zorla Dans
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('big_head_rain', 'Koca Kafa Laneti', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-950/80 hover:bg-indigo-900 text-indigo-100 border border-indigo-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="cap" className="w-3.5 h-3.5 shrink-0" />
                  Koca Kafa
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('slipper_rain', 'Terlik Yağmuru', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-purple-950/80 hover:bg-purple-900 text-purple-100 border border-purple-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="slipper" className="w-3.5 h-3.5 shrink-0" />
                  Terlik Yağmuru
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('shield', 'Balon Kalkan (+85)', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-teal-950/80 hover:bg-teal-900 text-teal-100 border border-teal-400/30 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="panda" className="w-3.5 h-3.5 shrink-0" />
                  Balon Kalkan
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSimulate('ban_hammer', 'Ban Çekici Şok Dalgası', randomViewer())
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-900/70 hover:bg-amber-800 text-amber-100 border border-amber-400/40 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <TikTokGiftIcon kind="rocket" className="w-3.5 h-3.5 shrink-0" />
                  Ban Çekici
                </button>
              </div>
            </div>

            {/* Section 3: Healing / Protection */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Koruma
              </span>
              <button
                type="button"
                onClick={() =>
                  onSimulate('heal', 'Kalp (%100 Tam Can)', randomViewer())
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 text-emerald-100 border border-emerald-400/30 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <TikTokGiftIcon kind="heart" className="w-4 h-4 shrink-0" />
                Kalp · %100 Tam Can (Dirilt)
              </button>
            </div>

            <div className="pt-1 border-t border-white/10 text-[10px] text-slate-400 text-center">
              WASD / Tıkla: Yürüt · Space: Zıpla
            </div>
          </div>
          )
        ) : tab === 'youtube' ? <YouTubeLivePanel status={youtube} onSwitchMode={mode=>{onUpdateSettings({combinedLayout:'wide'});onSwitchGameMode(mode);}}><details className="rounded-lg border border-white/10 p-2"><summary className="cursor-pointer text-xs font-bold text-violet-200">Tarla ve yayıncı kontrolleri / simülasyon</summary><div className="mt-2"><CombinedSimulator settings={settings} onUpdateSettings={onUpdateSettings} onSimulate={onSimulate} onStartChicken={onStartChicken} onStartTractor={onStartTractor} onStartFlock={onStartFlock} v2={gameMode==='combined_v2'}/></div></details></YouTubeLivePanel> : tab === 'tiktok' ? (
          <div className="flex flex-col gap-2.5">
            <form onSubmit={handleConnectSubmit} className="flex flex-col gap-2">
              <div className="flex items-center bg-slate-900 border border-white/15 rounded-xl px-3 py-2">
                <span className="text-slate-400 text-sm font-mono mr-1">@</span>
                <input
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="tiktok_kullanici_adi"
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              {connection.state === 'connected' ? (
                <button
                  type="button"
                  onClick={onDisconnectTikTok}
                  className="w-full px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Bağlantıyı Kes
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || !usernameInput.trim()}
                  className="w-full px-4 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {submitting ? 'Bağlanıyor...' : 'Canlı Yayına Bağlan'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onUpdateSettings({ greenScreen: !settings.greenScreen })}
                className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.greenScreen
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-slate-900 text-slate-200 border-white/15 hover:bg-slate-800'
                }`}
              >
                {settings.greenScreen ? 'Yeşil Perde Açık' : 'OBS Yeşil Perde'}
              </button>
            </form>

            <div className="text-[11px] leading-relaxed text-slate-300 bg-slate-900/70 border border-white/10 rounded-xl p-2.5">
              {connection.state === 'error' && connection.errorMessage
                ? connection.errorMessage
                : (gameMode === 'gamer' || gameMode === 'gamer_v2')
                    ? 'Takip ve hediyelere otomatik tepki verir. Simülatörden deneyebilir, yeşil perdeyle Live Studio içine yerleştirebilirsin.'
                  : gameMode === 'city'
                  ? 'Plaka veya il adı yaz: 48 / Muğla. Beğeniyle kendi karakterini hızlandır.'
                : gameMode === 'harvest'
                  ? 'Tarla komutları (! yok): katıl (orakla gir) · Beğeni (hızlan) · Gül (sayısı kadar hız & puan)'
                  : 'Chat komutları (! gerekmez): trol (2 trol) · katıl (savaşçı robot, ölmeden tekrar yazılmaz)'}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <form onSubmit={handleMusicSubmit} className="flex flex-col gap-2">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                YouTube Adresi (Video / Liste)
              </label>
              <div className="flex items-center gap-1.5 bg-slate-900 border border-white/15 rounded-xl px-2.5 py-2">
                <Music2 className="w-4 h-4 text-rose-400 shrink-0" />
                <input
                  type="text"
                  value={musicUrlInput}
                  onChange={(e) => setMusicUrlInput(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={!musicUrlInput.trim()}
                className="w-full px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                YouTube&apos;dan Çal
              </button>
            </form>

            {/* Playback Controls */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={!music.hasSource}
                onClick={onToggleMusicPlay}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {music.isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    Duraklat
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    Çal
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!music.hasSource}
                onClick={onStopMusic}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 border border-white/10 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-3 h-3 text-rose-400 shrink-0" />
                Durdur
              </button>

              <button
                type="button"
                onClick={onToggleMusicLoop}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  music.loop
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-900 border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                Döngü
              </button>
            </div>

            {/* Music Volume Slider */}
            <div className="bg-slate-900/70 border border-white/10 rounded-xl p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 tabular-nums">
                <span>Müzik Ses Seviyesi</span>
                <span className="font-mono text-emerald-300">%{music.volume}</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={music.volume}
                onChange={(e) => onSetMusicVolume(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            {/* Game SFX Volume Slider */}
            <div className="bg-slate-900/70 border border-white/10 rounded-xl p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 tabular-nums">
                <span>Oyun Sesleri (Efektler)</span>
                <span className="font-mono text-amber-300">
                  {settings.muted ? 'Kapalı' : `%${settings.sfxVolume}`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.muted ? 0 : settings.sfxVolume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateSettings({ sfxVolume: val, muted: val === 0 });
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            {/* Status & Ducking Info */}
            <div className="text-[11px] leading-relaxed text-slate-300 bg-slate-900/70 border border-white/10 rounded-xl p-2.5">
              {music.error ? (
                <span className="text-rose-300 font-medium">{music.error}</span>
              ) : music.needsInteraction ? (
                <span className="text-amber-300 font-medium">
                  Tarayıcı otomatik sesi durdurdu. Sağ alttaki küçük oynatıcıdaki Play tuşuna bir kez tıklayın.
                </span>
              ) : music.hasSource ? (
                <span>
                  <strong className="text-white block truncate">{music.title}</strong>
                  <span className="text-emerald-300/90">
                    {music.isPlaying
                      ? 'Müzik çalarken oyun efektleri otomatik kısılır.'
                      : 'Duraklatıldı · Efektler normal seviyede.'}
                  </span>
                </span>
              ) : (
                'YouTube müzik linki girildiğinde ses arka planda çalar ve oyun ses efektleri otomatik kısılır.'
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
