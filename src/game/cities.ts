export const CITY_NAMES = [
  'Adana','Adıyaman','Afyonkarahisar','Ağrı','Amasya','Ankara','Antalya','Artvin','Aydın','Balıkesir',
  'Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli',
  'Diyarbakır','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari',
  'Hatay','Isparta','Mersin','İstanbul','İzmir','Kars','Kastamonu','Kayseri','Kırklareli','Kırşehir',
  'Kocaeli','Konya','Kütahya','Malatya','Manisa','Kahramanmaraş','Mardin','Muğla','Muş','Nevşehir',
  'Niğde','Ordu','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Tekirdağ','Tokat',
  'Trabzon','Tunceli','Şanlıurfa','Uşak','Van','Yozgat','Zonguldak','Aksaray','Bayburt','Karaman',
  'Kırıkkale','Batman','Şırnak','Bartın','Ardahan','Iğdır','Yalova','Karabük','Kilis','Osmaniye','Düzce',
];
export const normalizePlace = (text: string) => text.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '').replace(/ı/g, 'i').trim().replace(/\s+/g, ' ');
export function parseCity(message: string): { code: number; district?: string } | null {
  const text = normalizePlace(message).replace(/[\u200B-\u200D\uFEFF]/g, '');
  const number = text.match(/^(\d{1,2})(?:\s+([a-z ]{2,32}))?$/);
  if (number) {
    const code = Number(number[1]);
    return code >= 1 && code <= 81 ? { code, district: number[2] ? message.trim().replace(/^\d{1,2}\s+/, '').slice(0, 32) : undefined } : null;
  }
  const aliases: Record<string, number> = { afyon: 3, icel: 33, ist: 34, maras: 46, urfa: 63 };
  const index = CITY_NAMES.findIndex(name => normalizePlace(name) === text);
  return index >= 0 ? { code: index + 1 } : aliases[text] ? { code: aliases[text] } : null;
}
const CITY_COLORS = ['#22d3ee', '#a78bfa', '#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#fb923c', '#f472b6', '#2dd4bf', '#c084fc', '#a3e635', '#38bdf8'];
export const cityColor = (code: number) => CITY_COLORS[(code * 7) % CITY_COLORS.length];
export const plate = (code: number) => String(code).padStart(2, '0');
