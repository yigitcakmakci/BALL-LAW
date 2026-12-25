// FERMAN'ın maç kuralları ve yasa kartları. Etkilerin karşılığı server/field.js içindedir.
import { TROOPS } from './war.js';

export const WIN_WARS = 4; // maçı alan savaş sayısı
export const POINT = 50; // rüşvet, tahmin ve davada 1 puanın karşılığı
export const SPOILS = 200; // savaş bitince her takıma, oyuncular bölüşür: rüşvete de gider orduya da
export const CARRY = 300; // sonraki savaşa en çok bu kadar para kalır
export const MAX_UNITS = 16; // oyuncu başına bölük
export const MAX_PATH = 28; // bir yolun en çok köşesi
export const MAX_VETS = 4; // oyuncu başına gazi bölük
export const MAX_MERCS = 2; // oyuncu başına paralı asker bölüğü
export const RIDER_EVERY = 15; // eksik ulağın yerine bu kadar saniyede bir yenisi gelir

export const PRIZE = 90; // ihaleden gelen birliğin gaziler arasındaki numarası

const at = (list, n) => list[Math.max(0, Math.min(list.length, n) - 1)];
// n: kalabalık takımın kişi sayısı. Para takıma verilir, oyuncular bölüşür; iki takımınki eşittir
export const potFor = (n) => at([1000, 1200, 1400, 1500], n);
export const shareOf = (pot, mates) => Math.floor(pot / mates / 10) * 10;
export const ridersFor = (mates) => at([3, 2, 2, 1], mates); // eldeki en çok ulak

// Gazi bölük yarı fiyatına geri çağrılır; ihaleden gelenin parası zarfla ödenmiştir
export const costOf = (u) => (u.prize ? 0 : u.vet == null ? TROOPS[u.type].price : TROOPS[u.type].price / 2);
export const costs = (units) => units.reduce((a, u) => a + costOf(u), 0);

// Hazır ordunun içindeki uygun bölüklerin yerine gaziler geçer, ihaleden gelen de katılır
export function recall(army, vets) {
  const rest = vets.filter((v) => !v.prize), prizes = vets.filter((v) => v.prize).map((v) => ({ ...v, vet: v.id }));
  return [...prizes, ...army.filter((u) => !TROOPS[u.type].rare).map((u) => { const i = rest.findIndex((v) => v.type === u.type), [v] = i < 0 ? [] : rest.splice(i, 1); return { ...u, vet: v?.id ?? null, rank: v?.rank ?? 0 }; })];
}

export const FERMAN_WHO = {
  courier: { text: 'Ulağı vurulan', hint: 'o komutanın bütün bölükleri' },
  order: { text: 'Emir alan', hint: 'ulak yanına varınca' },
  rout: { text: 'Dağılan', hint: 'kaçmaya başladığı an' },
  rally: { text: 'Toparlanan', hint: 'kaçmayı bıraktığı an' },
  water: { text: 'Suya giren', hint: 'dereye ya da buza her girişte' },
  wood: { text: 'Ormana giren', hint: 'her girişte' },
  hill: { text: 'Tepeye çıkan', hint: 'her çıkışta' },
  seal: { text: 'Mühre basan', hint: 'ortadaki mühre her girişte' },
  arrive: { text: 'Yolunu bitiren', hint: 'çizilen yolun sonunda' },
  half: { text: 'Yarısını kaybeden', hint: 'savaşta bir kez' },
  flank: { text: 'Arkadan vurulan', hint: 'dört saniyede en çok bir' },
  fight: { text: 'Kılıç çeken', hint: 'dövüşe her girişte' },
  shelled: { text: 'Gülle yiyen', hint: 'gülle kimin olursa olsun', needs: 'shell' },
  swapped: { text: 'Yer değiştiren', hint: 'yer değişen iki bölük de', needs: 'swap' },
};

export const FERMAN_WHAT = {
  haste: { text: 'koşar adım gider', hint: '10 saniye', shout: 'KOŞUYOR' },
  ice: { text: 'donup kalır', hint: '4 saniye kımıldamaz', shout: 'DONDU' },
  defect: { text: 'karşı tarafa geçer', hint: '10 saniye sonra geri döner', shout: 'TARAF DEĞİŞTİRDİ' },
  swap: { text: 'en yakın düşmanla yer değiştirir', hint: 'iki bölük birden ışınlanır', shout: 'YER DEĞİŞTİ' },
  shell: { text: 'üstüne gülle çeker', hint: 'üç gülle, yanındakini de vurur', shout: 'GÜLLE GELİYOR' },
  grow: { text: 'takviye alır', hint: 'üç asker katılır', shout: 'TAKVİYE GELDİ' },
  panic: { text: 'korkup dağılır', hint: 'kovalayan yoksa toparlanır', shout: 'PANİK' },
  veil: { text: 'görünmez olur', hint: '8 saniye, vurulunca belli olur', shout: 'KAYBOLDU' },
  rage: { text: 'iki kat sert vurur', hint: '10 saniye', shout: 'COŞTU' },
  retreat: { text: 'çadırına döner', hint: 'yolunu bırakır, geri yürür', shout: 'GERİ DÖNÜYOR' },
  wall: { text: 'barikat kurar', hint: 'önüne, hiç beklemeden', shout: 'BARİKAT KURDU' },
  jump: { text: 'mührün dibine ışınlanır', hint: 'düşmanın ortasına da düşebilir', shout: 'IŞINLANDI' },
};
