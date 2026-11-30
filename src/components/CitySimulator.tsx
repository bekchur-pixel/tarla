import { useState } from 'react';
import type { ActionType } from '../types/game';

export function CitySimulator({ onSimulate }: { onSimulate: (action: ActionType, label: string, username?: string, amount?: number) => void }) {
  const [username, setUsername] = useState('test_onur');
  const [comment, setComment] = useState('48');
  return <div className="flex flex-col gap-2">
    <label className="text-xs font-semibold text-cyan-200">Oyuncu adı<input aria-label="Memleket test oyuncusu" value={username} onChange={e => setUsername(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-white" /></label>
    <label className="text-xs font-semibold text-cyan-200">Plaka / şehir yorumu<input aria-label="Memleket test yorumu" value={comment} onChange={e => setComment(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-slate-900 p-2 text-white" /></label>
    <button type="button" onClick={() => onSimulate('chat_command', comment, username.trim() || 'test_onur')} className="rounded-lg bg-cyan-400 p-2 text-sm font-bold text-slate-950 cursor-pointer">Yorumu gönder</button>
    <button type="button" onClick={() => onSimulate('like_wave', 'Beğeni +20', username.trim() || 'test_onur', 20)} className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-950 p-2 text-sm font-bold text-fuchsia-100 cursor-pointer">Bu oyuncudan beğeni +20</button>
    <button type="button" onClick={() => ['48', '34', '06', '35', '61', '01'].forEach((city, i) => onSimulate('chat_command', city, `test_sehir_${i + 1}`))} className="rounded-lg border border-white/20 bg-slate-800 p-2 text-xs font-semibold text-white cursor-pointer">6 şehirle örnek yarış başlat</button>
    <p className="text-[11px] text-slate-400">Hediye gerekmez. Herkes şehir yorumu ile katılır. Aynı yorum ikinci karakter oluşturmaz.</p>
  </div>;
}
