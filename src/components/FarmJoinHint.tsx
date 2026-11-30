import { useEffect, useState } from 'react';
export function FarmJoinHint(){
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    let timer:number;
    const show=()=>{
      setVisible(true);
      timer=window.setTimeout(()=>{setVisible(false);timer=window.setTimeout(show,40000);},5000);
    };
    timer=window.setTimeout(show,8000);
    return()=>window.clearTimeout(timer);
  },[]);
  if(!visible)return null;
  return <div role="status" className="farm-join-hint absolute inset-x-2 bottom-2 rounded-xl border border-violet-300/40 bg-violet-950/90 px-2 py-1.5 text-center text-[clamp(12px,1.7vh,17px)] font-black leading-tight text-white">Katıl yaz, tarlaya katıl!</div>;
}
