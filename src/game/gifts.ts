export const GIFT_BOOST_SECONDS = 19.5;

// TikTok's standard Rose gift ID also identifies gifts with missing/localized names.
export function isRoseGift(gift: { giftId?: string | number; giftName?: string }): boolean {
  if(isRosaGift(gift))return false;
  if (String(gift.giftId ?? '') === '5655') return true;
  const name = (gift.giftName ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').trim();
  return /^(gul|rose)(?:$|[\s\p{P}\p{S}])/u.test(name) || name === '🌹';
}
export function isRosaGift(gift:{giftName?:string}):boolean {
  return /^rosa(?:$|[\s\p{P}\p{S}])/u.test((gift.giftName??'').normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').trim());
}

export function isTeaGift(gift: { giftName?: string }): boolean {
  const name = (gift.giftName ?? '').normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').trim();
  return /^(?:cay|tea|turkish tea|tea time)(?:$|[\s\p{P}\p{S}])/u.test(name);
}
export function farmSpeedMultiplier(farmer: { roseStacks: number; likeStacks: number; teaTimer?: number; chatTimer?:number; chatStacks?:number;roseBoostTimer?:number;rosaTimer?:number }): number {
  const chat=(farmer.chatTimer??0)>0?1+(farmer.chatStacks??0)*0.4:1;
  return (farmer.teaTimer ?? 0) > 0 ? 10 : (farmer.rosaTimer??0)>0 ? 6 : (farmer.roseBoostTimer??0)>0?3:Math.max(chat,1 + Math.min(3.6, farmer.roseStacks * 0.3 + farmer.likeStacks * 0.14));
}
