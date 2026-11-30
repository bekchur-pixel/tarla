import { CombinedEngine } from './game/CombinedEngine';
import { LiveActivityFeed, activityFromEvent, type ActivityItem } from './components/LiveActivityFeed';
import { CombinedHud } from './components/CombinedHud';
import { GamerVideoBackground } from './components/GamerVideoBackground';
import { GamerEngine, type GamerSnapshot } from './game/GamerEngine';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BroadcastHud } from './components/BroadcastHud';
import { ControlDock } from './components/ControlDock';
import { HarvestHud } from './components/HarvestHud';
import { CityHud } from './components/CityHud';
import { CityEngine } from './game/CityEngine';
import { CityRace, type CityRaceSnapshot } from './game/cityRace';
import { ArenaEngine } from './game/ArenaEngine';
import { HarvestEngine } from './game/HarvestEngine';
import { useYouTubeMusic } from './hooks/useYouTubeMusic';
import type {
  ActionType,
  GameHudSnapshot,
  GameMode,
  GameSettings,
  HarvestHudSnapshot,
  RoastBanner,
  StreamEventPayload,
  TikTokConnectionStatus,
  YouTubeLiveStatus,
} from './types/game';

const INITIAL_HUD: GameHudSnapshot = {
  hp: 130,
  maxHp: 130,
  shieldHp: 0,
  score: 0,
  gold: 0,
  goldGoal: 200000,
  level: 1,
  xp: 0,
  nextXp: 100,
  survivalSeconds: 0,
  bestSurvivalSeconds: 0,
  streamerWins: 0,
  chatWins: 0,
  enemyCount: 0,
  bossActive: false,
  bossName: '',
  bossHp: 0,
  bossMaxHp: 0,
  isGameOver: false,
  roundResult: null,
  reviveCountdown: 0,
  activeEffects: [],
  topTroll: null,
  topSaver: null,
  totalLikes: 0,
  totalGifts: 0,
};

const INITIAL_HARVEST_HUD: HarvestHudSnapshot = {
  farmerCount: 0,
  totalWheatHarvested: 0,
  ripeRatioPct: 100,
  totalRoses: 0,
  totalLikes: 0,
  elapsedSeconds: 0,
  leaderboard: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const broadcastFrameRef=useRef<HTMLDivElement|null>(null);
  const engineRef = useRef<ArenaEngine | HarvestEngine | CityEngine | GamerEngine | null>(null);

  const [gameMode, setGameMode] = useState<GameMode>('arena');
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [harvestHud, setHarvestHud] = useState<HarvestHudSnapshot>(INITIAL_HARVEST_HUD);
  const [gamerHud, setGamerHud] = useState<GamerSnapshot>({ reaction: null, waiting: 0, speaking: false });
  const [cityHud, setCityHud] = useState<CityRaceSnapshot>(() => new CityRace().snapshot());
  const [roasts, setRoasts] = useState<RoastBanner[]>([]);
  const [deathFlash, setDeathFlash] = useState<{ id: string; username: string } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activity,setActivity]=useState<ActivityItem[]>([]);
  const recordEvent=useCallback((event:StreamEventPayload)=>{
    const item=activityFromEvent(event);
    if(item)setActivity(previous=>[item,...previous].slice(0,150));
  },[]);
  const ytMusic = useYouTubeMusic();

  const [connection, setConnection] = useState<TikTokConnectionStatus>({
    state: 'disconnected',
    username: '',
    viewerCount: 0,
  });
  const [youtube,setYouTube]=useState<YouTubeLiveStatus>({state:'disconnected',username:'',viewerCount:0,platform:'youtube'});
  const liveConnection=youtube.state==='connected'?youtube:connection;

  const [settings, setSettings] = useState<GameSettings>({
    autoPilot: true,
    tiktokVerticalFrame: true,
    greenScreen: false,
    muted: false,
    sfxVolume: 60,
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const connectionRef = useRef(connection);
  connectionRef.current = liveConnection;

  const pushRoast = useCallback((banner: RoastBanner) => {
    setRoasts((prev) => [banner, ...prev].slice(0, 2));
    window.setTimeout(() => {
      setRoasts((prev) => prev.filter((item) => item.id !== banner.id));
    }, 3600);
  }, []);

  const pushDeathFlash = useCallback((username: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setDeathFlash({ id, username });
    window.setTimeout(() => {
      setDeathFlash((prev) => (prev?.id === id ? null : prev));
    }, 2600);
  }, []);

  // Mount active Three.js engine (Arena or Harvest) when gameMode changes
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setWebglError(null);
    setRoasts([]);
    setDeathFlash(null);

    if ((gameMode === 'combined' || gameMode === 'combined_v2')) {
      const engine = new CombinedEngine(container, {onHudUpdate:setHarvestHud,onGamerUpdate:setGamerHud,onRoast:pushRoast,onWebGlError:setWebglError},gameMode==='combined_v2'?'v2':'classic');
      engine.updateSettings(settingsRef.current);engine.setLiveStatus(connectionRef.current);engineRef.current=engine;
      return()=>{engine.dispose();engineRef.current=null;};
    }
    if ((gameMode === 'gamer' || gameMode === 'gamer_v2')) {
      const engine = new GamerEngine(container, { onHudUpdate: setGamerHud, onWebGlError: setWebglError }, gameMode === 'gamer_v2' ? 'v2' : 'classic');
      engine.updateSettings(settingsRef.current);
      engine.setLiveStatus(connectionRef.current);
      engineRef.current = engine;
      return () => { engine.dispose(); engineRef.current = null; };
    }

    if (gameMode === 'city') {
      const engine = new CityEngine(container, {
        onHudUpdate: setCityHud,
        onWebGlError: setWebglError,
      });
      engine.updateSettings(settingsRef.current);
      engineRef.current = engine;
      return () => { engine.dispose(); engineRef.current = null; };
    }

    if (gameMode === 'harvest') {
      const engine = new HarvestEngine(container, {
        onHudUpdate: (snapshot) => setHarvestHud(snapshot),
        onRoast: (banner) => pushRoast(banner),
        onWebGlError: (msg) => setWebglError(msg),
      });
      engine.updateSettings(settingsRef.current);
      engine.setLiveStatus(connectionRef.current);
      engineRef.current = engine;

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    }

    const engine = new ArenaEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRoast: (banner) => pushRoast(banner),
      onBruteDeath: (username) => pushDeathFlash(username),
      onWebGlError: (msg) => setWebglError(msg),
    });
    engine.updateSettings(settingsRef.current);
    engine.setLiveStatus(connectionRef.current);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [gameMode, pushRoast, pushDeathFlash]);

  // Resize Three.js canvas when toggling 9:16 TikTok vertical frame
  useEffect(() => {
    const id = window.setTimeout(() => {
      engineRef.current?.resize();
    }, 30);
    return () => window.clearTimeout(id);
  }, [settings.tiktokVerticalFrame]);

  // Subscribe to backend SSE stream for live TikTok events
  useEffect(() => {
    const source = new EventSource('/api/tiktok/stream');
    source.addEventListener('youtube_status',evt=>{
      try {setYouTube(JSON.parse((evt as MessageEvent).data) as YouTubeLiveStatus);}catch { /* Ignore malformed status. */ }
    });
    source.addEventListener('activity',evt=>{
      try {
        const item=JSON.parse((evt as MessageEvent).data) as ActivityItem;
        setActivity(previous=>[item,...previous].slice(0,150));
      }catch { /* Ignore malformed activity. */ }
    });

    source.addEventListener('status', (evt) => {
      try {
        const parsed = JSON.parse((evt as MessageEvent).data) as TikTokConnectionStatus;
        setConnection(parsed);
      } catch {
        // Ignore malformed status event
      }
    });

    source.addEventListener('game_event', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as StreamEventPayload;
        recordEvent(payload);
        if (payload.giftJoin && !(engineRef.current instanceof HarvestEngine)) return;
        engineRef.current?.handleStreamEvent(payload);
      } catch {
        // Ignore malformed game event
      }
    });

    return () => {
      source.close();
    };
  }, []);

  // Sync live connection / viewer count with 3D engine for adaptive bot spawning
  useEffect(() => {
    engineRef.current?.setLiveStatus(liveConnection);
  }, [liveConnection]);

  // Keyboard shortcut 'H' to hide/show bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyH' || e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  const handleConnectTikTok = useCallback(async (username: string) => {
    setConnection({ state: 'connecting', username, viewerCount: 0 });
    try {
      const res = await fetch('/api/tiktok/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConnection({
          state: 'error',
          username,
          viewerCount: 0,
          errorMessage: data.error || 'Bağlantı başarısız oldu.',
        });
      }
    } catch {
      setConnection({
        state: 'error',
        username,
        viewerCount: 0,
        errorMessage: 'Sunucuya ulaşılamadı.',
      });
    }
  }, []);

  const handleDisconnectTikTok = useCallback(async () => {
    await fetch('/api/tiktok/disconnect', { method: 'POST' }).catch(() => {});
  }, []);

  const handleSimulate = useCallback(
    (
      action: ActionType,
      label: string,
      username = 'test_izleyici',
      amount?: number,
    ) => {
      const payload: StreamEventPayload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source: 'simulator',
        username,
        action,
        label,
        giftName: action === 'random_gift' && (label === 'Çay'||label === 'Rosa') ? label : action === 'troll_army' ? 'Gül' : undefined,
        detail: action === 'chat_command' ? label : undefined,
        amount: amount ?? (action === 'like_wave' ? 20 : 1),
        timestamp: Date.now(),
      };
      engineRef.current?.handleStreamEvent(payload);
      recordEvent(payload);
    },
    [],
  );

  const handleResetGame = useCallback(() => {
    engineRef.current?.resetGame();
  }, []);

  return (
    <main className="relative w-screen h-screen bg-slate-950 flex items-center justify-center overflow-hidden">
      {/* Arena Frame: Centered 9:16 TikTok vertical frame (default) or full 16:9 viewport */}
      <div
        ref={broadcastFrameRef}
        className={
          (gameMode === 'combined' || gameMode === 'combined_v2')
            ? settings.combinedLayout==='wide'?'broadcast-frame relative w-[min(100vw,177.7778vh)] aspect-video overflow-hidden bg-slate-950':'broadcast-frame relative h-[min(96vh,960px)] aspect-[9/16] max-w-full overflow-hidden bg-slate-950'
            : (gameMode === 'gamer' || gameMode === 'gamer_v2')
            ? settings.gamerLayout === 'side' ? 'relative h-[90vh] aspect-[8/9] max-w-[96vw] overflow-hidden' : settings.gamerLayout === 'full' ? 'relative w-[min(1200px,96vw)] aspect-video max-h-[90vh] overflow-hidden' : 'relative w-[min(1440px,96vw)] aspect-[32/9] max-h-[80vh] overflow-hidden'
            : settings.tiktokVerticalFrame
            ? 'relative h-[min(96vh,900px)] aspect-[9/16] max-w-full rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl bg-sky-300'
            : 'relative w-full h-full overflow-hidden bg-sky-300'
        }
      >
        {((gameMode === 'gamer' || gameMode === 'gamer_v2') || (gameMode === 'combined' || gameMode === 'combined_v2')) && settings.gamerBackgroundVideo && <div className={(gameMode === 'combined' || gameMode === 'combined_v2')?(settings.combinedLayout==='wide'?'absolute right-0 top-0 h-[42%] w-[28%]':'absolute inset-x-0 top-0 h-[32%]'):'absolute inset-0'} style={{containerType:'size'}}><GamerVideoBackground videoId={settings.gamerBackgroundVideo}/></div>}
        {/* Dedicated WebGL Mount Container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {webglError && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/95 p-6 text-center">
            <div className="max-w-sm rounded-2xl border border-white/15 bg-slate-900 p-6">
              <h2 className="font-display text-lg font-bold text-white">
                3D Görüntü Başlatılamadı
              </h2>
              <p className="mt-2 text-sm text-slate-300">{webglError}</p>
            </div>
          </div>
        )}

        {/* Top Broadcast HUD, Action Hints & Roast Feed */}
        {(gameMode === 'combined' || gameMode === 'combined_v2') ? <CombinedHud farm={harvestHud} gamer={gamerHud} wide={settings.combinedLayout==='wide'} youtube={youtube}/> : (gameMode === 'gamer' || gameMode === 'gamer_v2') ? null : gameMode === 'city' ? (
          <CityHud
            hud={cityHud} connection={connection} music={ytMusic.music}
            sfxVolume={settings.sfxVolume} sfxMuted={settings.muted}
            onSetSfxVolume={(volume) => handleUpdateSettings({ sfxVolume: volume, muted: volume === 0 })}
            onToggleSfxMute={() => handleUpdateSettings({ muted: !settings.muted })}
            onLoadMusic={ytMusic.loadUrl} onToggleMusicPlay={ytMusic.togglePlay}
          />
        ) : gameMode === 'harvest' ? (
          <HarvestHud
            hud={harvestHud}
            connection={connection}
            roasts={roasts}
            music={ytMusic.music}
            sfxVolume={settings.sfxVolume}
            sfxMuted={settings.muted}
            onSetSfxVolume={(val) =>
              handleUpdateSettings({ sfxVolume: val, muted: val === 0 })
            }
            onToggleSfxMute={() =>
              handleUpdateSettings({
                muted: !settings.muted,
                sfxVolume: settings.muted && settings.sfxVolume === 0 ? 60 : settings.sfxVolume,
              })
            }
            onLoadMusic={ytMusic.loadUrl}
            onToggleMusicPlay={ytMusic.togglePlay}
          />
        ) : (
          <BroadcastHud
            hud={hud}
            connection={connection}
            roasts={roasts}
            deathFlash={deathFlash}
            music={ytMusic.music}
            sfxVolume={settings.sfxVolume}
            sfxMuted={settings.muted}
            onSetSfxVolume={(val) =>
              handleUpdateSettings({ sfxVolume: val, muted: val === 0 })
            }
            onToggleSfxMute={() =>
              handleUpdateSettings({
                muted: !settings.muted,
                sfxVolume: settings.muted && settings.sfxVolume === 0 ? 60 : settings.sfxVolume,
              })
            }
            onLoadMusic={ytMusic.loadUrl}
            onToggleMusicPlay={ytMusic.togglePlay}
            onReset={handleResetGame}
          />
        )}
      </div>

      {settings.combinedLayout!=='wide'&&((gameMode==='combined'||gameMode==='combined_v2')||(gameMode!=='gamer'&&gameMode!=='gamer_v2'&&settings.tiktokVerticalFrame))&&<LiveActivityFeed items={activity} connection={liveConnection} onClear={()=>setActivity([])}/>}
      {/* Collapsible Left Control Dock */}
      <ControlDock
        onBroadcastFullscreen={()=>{setDockCollapsed(true);void broadcastFrameRef.current?.requestFullscreen().catch(()=>{});}}
        youtube={youtube}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        gameMode={gameMode}
        onSwitchGameMode={setGameMode}
        connection={connection}
        settings={settings}
        music={ytMusic.music}
        onLoadMusic={ytMusic.loadUrl}
        onToggleMusicPlay={ytMusic.togglePlay}
        onStopMusic={ytMusic.stop}
        onSetMusicVolume={ytMusic.setVolume}
        onToggleMusicLoop={ytMusic.toggleLoop}
        onConnectTikTok={handleConnectTikTok}
        onDisconnectTikTok={handleDisconnectTikTok}
        onSimulate={handleSimulate}
        onUpdateSettings={handleUpdateSettings}
        onResetGame={handleResetGame}
        onStartFlock={() => {
          if (engineRef.current instanceof HarvestEngine) {
            if (!harvestHud.farmerCount) handleSimulate('chat_heavy', 'Tavuk testi', 'emre.yldz48');
            engineRef.current.startChickenFlock();
          }
        }}
        onStartChicken={() => {
          if (engineRef.current instanceof HarvestEngine) {
            if (!harvestHud.farmerCount) handleSimulate('chat_heavy', 'Tavuk test çiftçisi', 'emre.yldz48');
            engineRef.current.startGoldenChicken();
          }
        }}
        onStartTractor={() => {
          if (engineRef.current instanceof HarvestEngine) {
            if (!harvestHud.farmerCount) handleSimulate('chat_heavy', 'Traktör test çiftçisi', 'emre.yldz48');
            engineRef.current.startCrazyTractor();
          }
        }}
      />

      {/* Persistent YouTube Audio Player Host (non-occluded for browser audio; expands briefly if autoplay requires tap) */}
      <div
        aria-hidden={!ytMusic.music.needsInteraction}
        className={
          ytMusic.music.needsInteraction
            ? 'fixed bottom-3 right-3 z-40 w-[228px] rounded-xl overflow-hidden bg-slate-950 border border-amber-400/70 shadow-2xl'
            : 'pointer-events-none fixed bottom-2 right-2 z-10 w-[160px] h-[90px] opacity-[0.015] overflow-hidden'
        }
      >
        {ytMusic.music.needsInteraction && (
          <div className="px-2.5 py-1 bg-amber-400/15 border-b border-amber-400/30 text-[10px] font-semibold text-amber-200 text-center">
            Ses için aşağıdaki oynat tuşuna tıkla
          </div>
        )}
        <div
          ref={ytMusic.hostRef}
          className={ytMusic.music.needsInteraction ? 'w-[228px] h-[128px]' : 'w-full h-full'}
        />
      </div>
    </main>
  );
}
