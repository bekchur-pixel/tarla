import { useEffect, useState, useSyncExternalStore } from 'react';
import { microphone } from '../game/microphone';
export function MicrophoneControls(){
  const status=useSyncExternalStore(microphone.subscribe,microphone.getSnapshot);
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]),[device,setDevice]=useState('');
  useEffect(()=>{let cancelled=false;const refresh=()=>navigator.mediaDevices?.enumerateDevices().then(list=>{if(!cancelled)setDevices(list.filter(item=>item.kind==='audioinput'));}).catch(()=>{});void refresh();navigator.mediaDevices?.addEventListener('devicechange',refresh);return()=>{cancelled=true;navigator.mediaDevices?.removeEventListener('devicechange',refresh);};},[status.enabled]);
  return <div className="flex flex-col gap-2 rounded-xl border border-emerald-400/30 bg-slate-950 p-2 text-xs text-slate-200">
    <p className="font-bold text-emerald-200">Mikrofonla karakteri konuştur</p>
    <select aria-label="Karakter mikrofonu" value={device} disabled={status.pending} onChange={event=>{setDevice(event.target.value);if(status.enabled)void microphone.start(event.target.value);}} className="rounded-lg border border-white/15 bg-slate-900 p-2"><option value="">Varsayılan mikrofon</option>{devices.filter(item=>item.deviceId&&item.deviceId!=='default').map((item,i)=><option key={item.deviceId} value={item.deviceId}>{item.label||'Mikrofon '+(i+1)}</option>)}</select>
    <button onClick={()=>status.enabled||status.pending?microphone.stop():void microphone.start(device)} className="cursor-pointer rounded-lg bg-emerald-700 p-2 font-bold text-white">{status.pending?'İzin bekleniyor · İptal et':status.enabled?'Mikrofonu kapat':'Mikrofonu aç'}</button>
    <div className="h-2 overflow-hidden rounded bg-white/10" role="meter" aria-label="Mikrofon ses seviyesi" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(status.level*100)}><div className="h-full bg-emerald-400" style={{width:status.level*100+'%'}}/></div>
    <label>Hassasiyet: %{status.sensitivity}<input aria-label="Mikrofon hassasiyeti" className="mt-1 w-full" type="range" min={0} max={100} value={status.sensitivity} onChange={event=>microphone.setSensitivity(Number(event.target.value))}/></label>
    <p role="status" className="text-emerald-200">{status.enabled?(status.talking?'Seni dinliyor · Karakter seslendirmesi kapalı':'Mikrofon açık · Karakter seslendirmesi kapalı'):'Mikrofon kapalı'}</p>
    {status.error&&<p role="alert" className="text-rose-300">{status.error}</p>}
    <p className="text-[10px] leading-relaxed text-slate-400">Mikrofon açıkken tüm karakter seslendirmeleri otomatik kapanır, kapatınca geri açılır. Ses yalnızca ağız hareketi için cihazında analiz edilir; kaydedilmez, sunucuya gönderilmez ve hoparlöre verilmez. Yayına kendi sesin için OBS / Live Studio mikrofonunu açık tut. Karakterin kendi sesini duymaması için kulaklık kullan.</p>
  </div>;
}
