export interface ChatBoostState { chatStacks?:number; chatTimer?:number; lastBoostChatAt?:number; recentBoostChats?:string[] }
export function applyChatBoost(state:ChatBoostState,message:string,now:number):boolean {
  const text=message.normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  if(text.replace(/\s/g,'').length<3 || now-(state.lastBoostChatAt??-Infinity)<4)return false;
  const recent=(state.chatTimer??0)>0?(state.recentBoostChats??[]):[];
  if(recent.includes(text))return false;
  state.chatStacks=Math.min(5,((state.chatTimer??0)>0?(state.chatStacks??0):0)+1);
  state.chatTimer=20;state.lastBoostChatAt=now;
  state.recentBoostChats=[...recent,text].slice(-5);
  return true;
}
