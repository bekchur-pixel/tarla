export interface CharacterVoice {name:string;lang:string;voiceURI:string}
export function chooseCharacterVoice<T extends CharacterVoice>(voices:readonly T[],female=false,preferred?:string):T|undefined {
  const selected=preferred?voices.find(voice=>voice.voiceURI===preferred):undefined;
  if(selected)return selected;
  const turkish=voices.filter(voice=>voice.lang.toLowerCase().startsWith('tr'));
  if(!female)return turkish[0];
  return turkish.find(voice=>/emel|filiz|aylin|female|kadın/i.test(voice.name))
    ??turkish.find(voice=>/google/i.test(voice.name))
    ??turkish.find(voice=>!/tolga|male|erkek/i.test(voice.name))
    ??turkish[0];
}
