import { useEffect, useRef } from 'react';

export const FARM_ANNOUNCEMENTS = {
  welcome: { label: 'Karşılama anonsu', text: 'Yayına hoş geldiniz. Takip ederek ve katıl yazarak tarlayı sürebilirsiniz.' },
  likes: { label: 'Beğeni anonsu', text: 'Beğeni yaparak tarlayı daha hızlı sürebilir ve daha çok puan toplayabilirsiniz.' },
  rose: { label: 'Gül destek anonsu', text: 'Gül atarak hızlanabilirsiniz arkadaşlar. Desteklerinizi bekliyorum.' },
  gift: { label: 'Hediye için teşekkür', text: 'Hediye için teşekkürler.' },
  follow: { label: 'Takip edenlere teşekkür', text: 'Takip eden herkese teşekkürler.' },
  share: { label: 'Paylaşım anonsu', text: 'Yayını paylaşarak desteklerinizi bekliyoruz.' },
} as const;

// Announcements play only after an explicit control-panel button press.
export function useFarmWelcome(muted: boolean, volume: number): void {
  const settings = useRef({ muted, volume });
  settings.current = { muted, volume };
  const utterances = useRef(new Set<SpeechSynthesisUtterance>());
  useEffect(() => {
    if (muted || volume === 0) {
      if (utterances.current.size && 'speechSynthesis' in window) window.speechSynthesis.cancel();
      utterances.current.clear();
    } else {
      for (const line of utterances.current) line.volume = Math.min(1, volume / 100);
    }
  }, [muted, volume]);
  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const play = (text: string) => {
      const config = settings.current;
      if (config.muted || config.volume <= 0) return;
      const line = new SpeechSynthesisUtterance(text);
      line.lang = 'tr-TR';
      line.voice = window.speechSynthesis.getVoices().find(voice => voice.lang.toLowerCase().startsWith('tr')) ?? null;
      line.rate = 0.95;
      line.volume = Math.min(1, config.volume / 100);
      utterances.current.add(line);
      line.onend = line.onerror = () => { utterances.current.delete(line); };
      // SpeechSynthesis queues speak calls in order; never cancel an active announcement here.
      window.speechSynthesis.speak(line);
    };
    const speak = (event: Event) => {
      const key = (event as CustomEvent<keyof typeof FARM_ANNOUNCEMENTS>).detail;
      if (Object.hasOwn(FARM_ANNOUNCEMENTS, key)) play(FARM_ANNOUNCEMENTS[key].text);
    };
    const joined = (event: Event) => {
      const name = (event as CustomEvent<string>).detail;
      if (typeof name !== 'string' || settings.current.muted || settings.current.volume <= 0) return;
      const spokenName = name.replace(/[@_]+/g, ' ').replace(/[^\p{L}\p{N} .-]/gu, '').trim().slice(0, 40) || 'Yeni oyuncu';
      play(spokenName + ' tarlaya katıldı.');
    };
    window.addEventListener('farm-player-joined', joined);
    window.addEventListener('farm-announcement', speak);
    return () => {
      window.removeEventListener('farm-announcement', speak);
      window.removeEventListener('farm-player-joined', joined);
      if (utterances.current.size) window.speechSynthesis.cancel();
      utterances.current.clear();
    };
  }, []);
}
