import { NaturalVoiceService } from './src/server/naturalVoice';
import { createServer as createHttpServer } from 'node:http';
import 'dotenv/config';
import { YouTubeLive } from './src/server/youtubeLive';
import { isJoinCommand, readChatMessage } from './src/game/chatCommands';
import { isRoseGift } from './src/game/gifts';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  TikTokLiveConnection,
  WebcastEvent,
  ControlEvent,
  RoomIdRouteConfig,
  IsLiveRouteConfig,
} from 'tiktok-live-connector';

// Disable paid/permission-gated EulerStream fallback endpoints (100% free path)
RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;
IsLiveRouteConfig.skipFetchRoomIdFromEulerRoute = true;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ActionType =
  | 'like_wave'
  | 'follow_drop'
  | 'chat_command'
  | 'chat_troll'
  | 'chat_heavy'
  | 'troll_army'
  | 'random_gift'
  | 'freeze'
  | 'big_head_rain'
  | 'dance_curse'
  | 'slipper_rain'
  | 'mega_boss'
  | 'heal'
  | 'shield'
  | 'ban_hammer';

interface StreamEventPayload {
  id: string;
  source: 'tiktok' | 'youtube' | 'simulator';
  community?:boolean;
  username: string;
  avatarUrl?: string;
  action: ActionType;
  label: string;
  giftName?: string;
  giftId?: string;
  giftJoin?: boolean;
  detail?: string;
  amount?: number;
  diamonds?: number;
  timestamp: number;
}

interface ConnectionState {
  state: 'disconnected' | 'connecting' | 'connected' | 'error';
  username: string;
  viewerCount: number;
  ownerAvatarUrl?: string;
  errorMessage?: string;
}

const app = express();
app.use(express.json());
const naturalVoice=new NaturalVoiceService();
app.post('/api/character/voice',async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(typeof req.body?.text!=='string'||!req.body.text.trim()||req.body.text.length>1000){res.status(400).json({error:'Ses metni 1–1000 karakter olmalı.'});return;}
  try{res.json(await naturalVoice.generate(req.body.text));}
  catch{res.status(503).json({error:'Doğal kadın sesi servisine ulaşılamıyor. İnterneti kontrol edip tekrar dene.'});}
});

const sseClients = new Set<Response>();
const chatDiagnostics = {
  received: 0,
  joinCommands: 0,
  lastMessage: null as null | { username: string; comment: string; isJoin: boolean; timestamp: number },
};
let activeConnection: TikTokLiveConnection | null = null;
let connectionStatus: ConnectionState = {
  state: 'disconnected',
  username: '',
  viewerCount: 0,
};

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function pickBestImageUrl(urls: unknown): string | undefined {
  if (!Array.isArray(urls)) return undefined;
  const httpsUrls = urls.filter(
    (u): u is string => typeof u === 'string' && u.startsWith('https://'),
  );
  if (httpsUrls.length === 0) return undefined;
  // Prefer browser-decodable formats (.jpeg/.jpg/.webp/.png) over .heic/.avif
  return (
    httpsUrls.find((u) => /\.(jpe?g|webp|png)(\?|$)/i.test(u) && !u.includes('.heic')) ||
    httpsUrls.find((u) => !u.toLowerCase().includes('.heic')) ||
    httpsUrls[0]
  );
}

function extractImageField(obj: unknown): string | undefined {
  if (!obj || typeof obj !== 'object') return undefined;
  const rec = obj as Record<string, unknown>;
  return pickBestImageUrl(rec.urlList) || pickBestImageUrl(rec.url_list) || pickBestImageUrl(rec.url);
}

function extractAvatarUrl(user: unknown): string | undefined {
  if (!user || typeof user !== 'object') return undefined;
  const u = user as Record<string, unknown>;
  return (
    extractImageField(u.avatarThumb) ||
    extractImageField(u.avatar_thumb) ||
    extractImageField(u.avatarMedium) ||
    extractImageField(u.avatar_medium) ||
    extractImageField(u.avatarLarge) ||
    extractImageField(u.avatar_large) ||
    extractImageField(u.profilePicture) ||
    (typeof u.profilePictureUrl === 'string' && u.profilePictureUrl.startsWith('https://')
      ? u.profilePictureUrl
      : undefined) ||
    (typeof u.profilePictureUrls === 'string' && u.profilePictureUrls.startsWith('https://')
      ? u.profilePictureUrls
      : undefined)
  );
}

function broadcastSse(eventName: string, data: unknown): void {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    client.write(payload);
  }
}

function setStatus(next: ConnectionState): void {
  connectionStatus = next;
  broadcastSse('status', connectionStatus);
}
const youtubeLive=new YouTubeLive(event=>broadcastSse('game_event',event),status=>broadcastSse('youtube_status',status));
app.get('/api/youtube/status',(_req,res)=>res.json({...youtubeLive.status,configured:Boolean(process.env.YOUTUBE_API_KEY)}));
app.post('/api/youtube/connect',async(req,res)=>{
  try {
    await youtubeLive.connect(typeof req.body?.url==='string'?req.body.url:'',typeof req.body?.apiKey==='string'&&req.body.apiKey.trim()?req.body.apiKey:process.env.YOUTUBE_API_KEY??'',req.body?.communityLikes!==false,req.body?.pollSeconds);
    res.json({ok:true,status:youtubeLive.status});
  }catch(error){res.status(400).json({error:error instanceof Error?error.message:'YouTube bağlantısı kurulamadı.'});}
});
app.post('/api/youtube/disconnect',(_req,res)=>{youtubeLive.disconnect();res.json({ok:true,status:youtubeLive.status});});

function mapGiftToAction(
  giftName: string,
  diamondUnit: number,
): {
  action: ActionType;
  label: string;
} {
  const name = giftName.toLowerCase();

  // Kalp -> Canı %100 doldurur
  if (
    name.includes('heart') ||
    name.includes('kalp') ||
    name.includes('gg') ||
    name.includes('finger') ||
    name.includes('love')
  ) {
    return { action: 'heal', label: `${giftName} (%100 Can!)` };
  }

  // Boss hediyeleri (95+ jeton / Taç / Corgi / Boks / Aslan vb.)
  if (
    name.includes('crown') ||
    name.includes('taç') ||
    name.includes('tac') ||
    name.includes('corgi') ||
    name.includes('boxing') ||
    name.includes('boks') ||
    name.includes('sunglasses') ||
    name.includes('gözlük') ||
    name.includes('lion') ||
    name.includes('aslan') ||
    name.includes('universe') ||
    name.includes('galaxy') ||
    name.includes('dragon') ||
    name.includes('whale') ||
    diamondUnit >= 95
  ) {
    return { action: 'mega_boss', label: `${giftName} (DEV KRAL KEBAPÇI!)` };
  }

  // 5+ Jeton değerindeki tüm diğer hediyeler -> Rastgele Aksiyon (Buz/Dans/Koca Kafa/Terlik/Kalkan/Ban Çekici)
  if (
    diamondUnit >= 5 ||
    name.includes('panda') ||
    name.includes('disco') ||
    name.includes('donut') ||
    name.includes('doughnut') ||
    name.includes('tea') ||
    name.includes('çay') ||
    name.includes('cay') ||
    name.includes('coffee') ||
    name.includes('rocket') ||
    name.includes('roket') ||
    name.includes('hat') ||
    name.includes('şapka') ||
    name.includes('slipper') ||
    name.includes('terlik')
  ) {
    return { action: 'random_gift', label: `${giftName} (Sürpriz 5+ Jeton!)` };
  }

  // Gül (ve 1-4 jeton hediyeler) -> 15 Trol Ordusu
  return { action: 'troll_army', label: `${giftName} (15 Trol Ordusu!)` };
}

function parseChatCommand(comment: string): {
  action: ActionType;
  label: string;
} | null {
  const cleaned = comment.trim().toLowerCase().replace(/^!+/, '');
  const firstWord = cleaned.split(/\s+/)[0] || '';

  if (isJoinCommand(comment)) {
    return { action: 'chat_heavy', label: 'Chat: katıl (Savaşçı Robot!)' };
  }
  if (firstWord === 'trol' || firstWord === 'troll') {
    return { action: 'chat_troll', label: 'Chat: trol' };
  }
  return null;
}

async function disconnectTikTok(): Promise<void> {
  if (activeConnection) {
    try {
      await activeConnection.disconnect();
    } catch {
      // Ignore disconnect errors on stale socket
    }
    activeConnection = null;
  }
  setStatus({
    state: 'disconnected',
    username: '',
    viewerCount: 0,
  });
}

app.get('/api/tiktok/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  sseClients.add(res);
  res.write(`event: youtube_status\ndata: ${JSON.stringify(youtubeLive.status)}\n\n`);
  res.write(`event: status\ndata: ${JSON.stringify(connectionStatus)}\n\n`);

  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.get('/api/tiktok/status', (_req: Request, res: Response) => {
  res.json(connectionStatus);
});

app.get('/api/tiktok/diagnostics', (_req: Request, res: Response) => {
  res.json({ connection: connectionStatus, browserCount: sseClients.size, chat: chatDiagnostics });
});

app.get('/api/avatar-proxy', async (req: Request, res: Response) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).end();
    return;
  }
  const host = parsed.hostname.toLowerCase();
  const allowed =
    parsed.protocol === 'https:' &&
    (host.endsWith('.tiktokcdn.com') ||
      host.endsWith('.tiktokcdn-us.com') ||
      host.endsWith('.tiktokcdn-eu.com') ||
      host.endsWith('.tiktokcdn-in.com') ||
      host.endsWith('.ibytedtos.com') ||
      host.endsWith('.byteimg.com') ||
      host.endsWith('.muscdn.com') ||
      host.endsWith('.tiktokv.com') ||
      host.endsWith('.ttwstatic.com') ||
      host.endsWith('.byteoversea.com') ||
      host.endsWith('.pstatp.com') ||
      host.endsWith('.tiktok.com') || host==='yt3.ggpht.com' || host==='yt3.googleusercontent.com');
  if (!allowed) {
    res.status(403).end();
    return;
  }
  try {
    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(6000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Referer: 'https://www.tiktok.com/',
        Accept: 'image/webp,image/jpeg,image/png,image/*,*/*;q=0.8',
      },
    });
    if (!upstream.ok) {
      res.status(502).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      res.status(415).end();
      return;
    }
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType.startsWith('image/') ? contentType : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

app.post('/api/tiktok/disconnect', async (_req: Request, res: Response) => {
  await disconnectTikTok();
  res.json({ ok: true, status: connectionStatus });
});

app.post('/api/tiktok/connect', async (req: Request, res: Response) => {
  const rawUsername = typeof req.body?.username === 'string' ? req.body.username : '';
  const cleanUsername = rawUsername.trim().replace(/^@+/, '');

  if (!cleanUsername || cleanUsername.length > 64) {
    res.status(400).json({ error: 'Geçerli bir TikTok kullanıcı adı girin.' });
    return;
  }

  await disconnectTikTok();
  setStatus({
    state: 'connecting',
    username: cleanUsername,
    viewerCount: 0,
  });

  const connection = new TikTokLiveConnection(cleanUsername, {
    processInitialData: false,
    enableExtendedGiftInfo: false,
    fetchRoomInfoOnConnect: true,
  });
  activeConnection = connection;

  connection.on(ControlEvent.CONNECTED, (state) => {
    if (activeConnection !== connection) return;
    const rawRoom = state?.roomInfo as Record<string, unknown> | null | undefined;
    const roomData =
      rawRoom && typeof rawRoom.data === 'object' && rawRoom.data !== null
        ? (rawRoom.data as Record<string, unknown>)
        : rawRoom;
    const userCount =
      typeof roomData?.user_count === 'number'
        ? roomData.user_count
        : typeof roomData?.userCount === 'number'
          ? roomData.userCount
          : 0;
    const ownerAvatarUrl = extractAvatarUrl(roomData?.owner);
    setStatus({
      state: 'connected',
      username: cleanUsername,
      viewerCount: userCount,
      ownerAvatarUrl,
    });
  });

  connection.on(ControlEvent.DISCONNECTED, () => {
    if (activeConnection !== connection) return;
    setStatus({
      state: 'disconnected',
      username: cleanUsername,
      viewerCount: 0,
    });
  });

  connection.on(ControlEvent.ERROR, (err) => {
    if (activeConnection !== connection) return;
    const message = err instanceof Error ? err.message : 'Bağlantı hatası oluştu';
    setStatus({
      state: 'error',
      username: cleanUsername,
      viewerCount: 0,
      errorMessage: message,
    });
  });

  connection.on(WebcastEvent.ROOM_USER, (data) => {
    if (activeConnection !== connection) return;
    const viewerCount = Number(data.total) || 0;
    setStatus({
      ...connectionStatus,
      viewerCount,
    });
  });

  connection.on(WebcastEvent.MEMBER, (data) => {
    if(activeConnection!==connection)return;
    broadcastSse('activity',{id:makeId(),username:data.user?.displayId||data.user?.nickname||'izleyici',kind:'Giriş',text:'Yayına katıldı',timestamp:Date.now()});
  });
  connection.on(WebcastEvent.SHARE, (data) => {
    if(activeConnection!==connection)return;
    broadcastSse('activity',{id:makeId(),username:data.user?.displayId||data.user?.nickname||'izleyici',kind:'Paylaşım',text:'Yayını paylaştı',timestamp:Date.now()});
  });
  connection.on(WebcastEvent.LIKE, (data) => {
    const username = data.user?.displayId || data.user?.nickname || 'izleyici';
    const avatarUrl = extractAvatarUrl(data.user);
    const likeCount = typeof data.count === 'number' ? Math.max(1, data.count) : 1;
    const event: StreamEventPayload = {
      id: makeId(),
      source: 'tiktok',
      username,
      avatarUrl,
      action: 'like_wave',
      label: `Beğeni x${likeCount}`,
      amount: likeCount,
      timestamp: Date.now(),
    };
    broadcastSse('game_event', event);
  });

  connection.on(WebcastEvent.FOLLOW, (data) => {
    const username = data.user?.displayId || data.user?.nickname || 'yeni_takipci';
    const avatarUrl = extractAvatarUrl(data.user);
    const event: StreamEventPayload = {
      id: makeId(),
      source: 'tiktok',
      username,
      avatarUrl,
      action: 'follow_drop',
      label: 'Takip Etti!',
      timestamp: Date.now(),
    };
    broadcastSse('game_event', event);
  });

  connection.on(WebcastEvent.CHAT, (data) => {
    if (activeConnection !== connection) return;
    const username = data.user?.displayId || data.user?.nickname || 'chat_uyesi';
    const avatarUrl = extractAvatarUrl(data.user);
    const comment = readChatMessage(data);
    const cmd = parseChatCommand(comment);
    const isJoin = isJoinCommand(comment);
    chatDiagnostics.received++;
    if (isJoin) chatDiagnostics.joinCommands++;
    chatDiagnostics.lastMessage = { username, comment: comment.slice(0, 80), isJoin, timestamp: Date.now() };
    console.log(`[TikTok chat] @${username}: ${JSON.stringify(comment.slice(0, 80))} -> ${isJoin ? 'KATILIM' : 'sohbet'} (${sseClients.size} ekran)`);
    const event: StreamEventPayload = {
      id: makeId(),
      source: 'tiktok',
      username,
      avatarUrl,
      action: cmd ? cmd.action : 'chat_command',
      label: cmd ? cmd.label : comment.slice(0, 48),
      detail: comment.slice(0, 80),
      timestamp: Date.now(),
    };
    broadcastSse('game_event', event);
  });

  connection.on(WebcastEvent.GIFT, (data) => {
    if (activeConnection !== connection) return;
    const giftId = String(data.giftId || data.gift?.id || '');
    const rawGiftName = data.gift?.name || data.extendedGiftInfo?.name;
    const rose = isRoseGift({ giftId, giftName: rawGiftName });
    const giftName = rose ? 'Rose' : rawGiftName || 'Hediye';
    const username = data.user?.displayId || data.user?.nickname || 'hediye_gonderen';
    const avatarUrl = extractAvatarUrl(data.user);
    // Join immediately; streak gifts report their final count only when the combo ends.
    broadcastSse('game_event', {
        id: makeId(), source: 'tiktok', username, avatarUrl,
        action: 'chat_heavy', label: 'Hediye ile katıldı', giftJoin: true, timestamp: Date.now(),
    } satisfies StreamEventPayload);
    const giftType = data.gift?.type ?? 0;
    const repeatEnd = Boolean(data.repeatEnd);
    if (giftType === 1 && !repeatEnd) {
      return;
    }

    const repeatCount = typeof data.repeatCount === 'number' ? Math.max(1, data.repeatCount) : 1;
    const diamondUnit = typeof data.gift?.diamondCount === 'number'
      ? data.gift.diamondCount
      : 1;
    const totalDiamonds = diamondUnit * repeatCount;
    const mapped = mapGiftToAction(giftName, diamondUnit);

    const event: StreamEventPayload = {
      id: makeId(),
      source: 'tiktok',
      username,
      avatarUrl,
      action: mapped.action,
      label: repeatCount > 1 ? `${mapped.label} x${repeatCount}` : mapped.label,
      giftName,
      giftId,
      amount: repeatCount,
      diamonds: totalDiamonds,
      timestamp: Date.now(),
    };
    broadcastSse('game_event', event);
  });

  try {
    await connection.connect();
    res.json({ ok: true, status: connectionStatus });
  } catch (err) {
    if (activeConnection === connection) {
      activeConnection = null;
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    const lower = rawMsg.toLowerCase();
    const friendly =
      lower.includes('offline') || lower.includes('not online') || lower.includes("isn't online")
        ? `@${cleanUsername} şu an canlı yayında değil. Simülatör ile test edebilirsiniz.`
        : `@${cleanUsername} yayınına bağlanılamadı (${rawMsg}). Test için Simülatör Modunu kullanabilirsiniz.`;
    setStatus({
      state: 'error',
      username: cleanUsername,
      viewerCount: 0,
      errorMessage: friendly,
    });
    res.status(400).json({ error: friendly });
  }
});

app.post('/api/tiktok/simulate', (req: Request, res: Response) => {
  const action = req.body?.action as ActionType | undefined;
  const username =
    typeof req.body?.username === 'string' && req.body.username.trim()
      ? req.body.username.trim().slice(0, 32)
      : 'test_izleyici';
  const label =
    typeof req.body?.label === 'string' ? req.body.label.slice(0, 64) : 'Simülasyon Olayı';
  const detail =
    typeof req.body?.detail === 'string' ? req.body.detail.slice(0, 80) : undefined;
  const amount =
    typeof req.body?.amount === 'number' && Number.isFinite(req.body.amount)
      ? Math.max(1, Math.min(1000, Math.floor(req.body.amount)))
      : undefined;
  const giftName =
    typeof req.body?.giftName === 'string' ? req.body.giftName.slice(0, 48) : undefined;

  if (!action) {
    res.status(400).json({ error: 'action gerekli' });
    return;
  }

  const event: StreamEventPayload = {
    id: makeId(),
    source: 'simulator',
    username,
    action,
    label,
    detail,
    amount,
    giftName,
    timestamp: Date.now(),
  };
  broadcastSse('game_event', event);
  res.json({ ok: true, event });
});

async function startServer(): Promise<void> {
  const httpServer = createHttpServer(app);
  const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--production');

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        // Share the application port instead of reserving Vite's global 24678 port.
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.on('error', (error) => {
    console.error('HTTP sunucusu başlatılamadı:', error.message);
    process.exit(1);
  });
  httpServer.listen(port, process.env.HOST || '127.0.0.1', () => {
    console.log(`Yayıncı Arenası sunucusu port ${port} üzerinde hazır.`);
  });
}

startServer().catch((error) => {
  console.error('Sunucu başlatılamadı:', error);
  process.exit(1);
});
