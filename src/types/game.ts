export type GameMode = 'arena' | 'harvest' | 'city' | 'gamer' | 'gamer_v2' | 'combined' | 'combined_v2';

export type ActionType =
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

export interface StreamEventPayload {
  id: string;
  source: 'tiktok' | 'youtube' | 'simulator';
  community?: boolean;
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

export interface ActiveEffect {
  id: 'freeze' | 'big_head' | 'dance' | 'shield' | 'ban_hammer' | 'slip';
  label: string;
  remaining: number;
  duration: number;
  kind: 'troll' | 'save';
}

export interface MvpEntry {
  username: string;
  points: number;
}

export interface GameHudSnapshot {
  hp: number;
  maxHp: number;
  shieldHp: number;
  score: number;
  gold: number;
  goldGoal: number;
  level: number;
  xp: number;
  nextXp: number;
  survivalSeconds: number;
  bestSurvivalSeconds: number;
  streamerWins: number;
  chatWins: number;
  enemyCount: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  isGameOver: boolean;
  roundResult: 'win' | 'lose' | null;
  reviveCountdown: number;
  activeEffects: ActiveEffect[];
  topTroll: MvpEntry | null;
  topSaver: MvpEntry | null;
  totalLikes: number;
  totalGifts: number;
}

export interface RoastBanner {
  id: string;
  username: string;
  text: string;
  kind: 'troll' | 'save' | 'boss' | 'info';
  timestamp: number;
}

export interface TikTokConnectionStatus {
  platform?: 'tiktok' | 'youtube';
  state: 'disconnected' | 'connecting' | 'connected' | 'error';
  username: string;
  viewerCount: number;
  ownerAvatarUrl?: string;
  errorMessage?: string;
}
export interface YouTubeLiveStatus extends TikTokConnectionStatus {
  subscriberCount?:number;
  subscribersHidden?:boolean;
  subscriberError?:string;
  videoId?:string;
  title?:string;
  likeCount?:number;
  communityLikes?:boolean;
  pollSeconds?:number;
  configured?:boolean;
}

export interface GameSettings {
  combinedLayout?:'vertical'|'wide';
  gamerRoom?: boolean;
  gamerVoiceURI?: string;
  gamerChatter?: boolean;
  gamerAutoGifts?: boolean;
  gamerBackgroundVideo?: string;
  gamerLayout?: 'half' | 'full' | 'side';
  gamerAutoLikes?: boolean;
  autoPilot: boolean;
  tiktokVerticalFrame: boolean;
  greenScreen: boolean;
  muted: boolean;
  sfxVolume: number;
}

export interface YouTubeMusicState {
  hasSource: boolean;
  sourceUrl: string;
  title: string;
  isPlaying: boolean;
  isBuffering: boolean;
  needsInteraction: boolean;
  volume: number;
  loop: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
}

export interface HarvestLeaderboardEntry {
  username: string;
  avatarUrl?: string;
  color: string;
  score: number;
  roses: number;
  likes: number;
  speedMultiplier: number;
  isBot?: boolean;
}

export interface HarvestHudSnapshot {
  flock?: import('../game/chickenFlock').FlockSnapshot;
  roseAlert?: { id: string; username: string; kind?: 'rose' | 'tea' | 'rosa' };
  chicken?: import('../game/goldenChicken').ChickenSnapshot;
  tractor?: import('../game/crazyTractor').TractorSnapshot;
  farmerCount: number;
  totalWheatHarvested: number;
  ripeRatioPct: number;
  totalRoses: number;
  totalLikes: number;
  elapsedSeconds: number;
  leaderboard: HarvestLeaderboardEntry[];
}
