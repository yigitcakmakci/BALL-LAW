// SON KAT'ın sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { PAY, PULL, ROWS } from './rules.js';

export default {
  hint: 'Su yükseliyor, sen de yüksel', call: "SON KAT'a", sign: ['SON KAT', '#b5533f'], paper: 'Kat Maliki', go: 'Su geliyor',
  place: 'Su basan apartman', points: [['+1', 'senden önce ıslanan her oyuncu'], [`+${PAY.roof}`, 'çatıya ilk çıkana']],
  note: (rounds) => `${ROWS} katlı apartman, ${rounds} tur`, touch: ['Zıpla', 'Çek'], writer: 'İlk sen ıslandın.', none: 'İlk ıslanan, ilk yasayı yazar.',
  keys: { desk: [[['A', 'D'], 'Yürü'], [['Boşluk'], 'Zıpla, basılı tutarsan yüksek'], [['Shift'], 'Üstündekini ayağından çek'], [['S'], 'Alt kata in'], [[], 'İlk ıslanan yasa yazar']], phone: [[['Sol altı sürükle'], 'Yürü'], [['Zıpla tuşu'], 'Zıpla'], [['Çek tuşu'], 'Üstündekini çek']] },
  how: [
    ['Tırman', 'Pervazlara, balkonlara ve klimalara alttan geçip üstüne basarsın. Su her saniye biraz daha hızlı yükselir.'],
    ['Zıpla', 'Boşluk tuşunu basılı tutarsan yüksek, hemen bırakırsan alçak zıplarsın. Sarı çamaşır ipi iki kat fırlatır.', 'Zıpla tuşunu basılı tutarsan yüksek, hemen bırakırsan alçak zıplarsın. Sarı çamaşır ipi iki kat fırlatır.'],
    ['Kafaya bas', 'Birinin üstüne düşersen sen sekersin, o aşağı iner.'],
    ['Ayaktan çek', `Hemen üstündeki oyuncuyu Shift ile aşağı çeker, kendin yukarı sıçrarsın. ${String(PULL.cool).replace('.', ',')} saniyede bir.`, `Hemen üstündeki oyuncuyu Çek tuşuyla aşağı çeker, kendin yukarı sıçrarsın. ${String(PULL.cool).replace('.', ',')} saniyede bir.`],
    ['Islanınca', 'Simidinle yüzersin. Boşluk, üstündeki kurulara su fışkırtır.', 'Simidinle yüzersin. Zıpla tuşu, üstündeki kurulara su fışkırtır.'],
    ['Puan', `Senden önce ıslanan her oyuncu için 1, çatıya ilk çıkana ${PAY.roof}. En son kuru kalan turu alır.`],
    ['Yasalar', 'İlk ıslanan yazar. Çoğu yasa iki yüzlüdür: yukarı fırlatan da var, suyu yükselten de.'],
  ],
  tips: [
    { id: 'sk-tirman', on: ['countdown', 'playing'], done: (s) => s.up > 380, text: '[A][D] ile yürü, [Boşluk] ile üst pervaza zıpla.', phone: 'Sol altı sürükleyip yürü, Zıpla tuşuyla üst pervaza çık.' },
    { id: 'sk-cek', on: ['playing'], when: (s) => s.up > 380 && !s.wet, text: 'Hemen üstünde biri varsa [Shift] onu ayağından çeker, seni yukarı atar.', phone: 'Hemen üstünde biri varsa Çek tuşu onu ayağından çeker, seni yukarı atar.' },
    { id: 'sk-islak', on: ['playing'], when: (s) => s.wet, text: 'Islandın: birinin altına yüzüp [Boşluk] ile su fışkırt.', phone: 'Islandın: birinin altına yüzüp Zıpla tuşuyla su fışkırt.' },
  ],
  row: (q) => (q.out ? 'ıslak' : `${q.kat}. kat`),
  sheet: { title: (n) => `${n}. baskın`, last: 'Son baskın', sub: (r, name) => (r.writer !== null ? `İlk ıslanan: ${name(r.writer)}` : ''), cols: [['kat', 'kat'], ['basti', 'kafaya bastı'], ['cekti', 'çekti'], ['kuru', 'sonu', (v) => (v ? 'kuru' : 'ıslak')]] },
  final: (p) => `${p.wins} turda kuru`,
  news({ most, all, add }) {
    let { p, n } = most('s_basti'); if (n > 3) add(2 + n * 0.2, 'Komşu kafasını merdiven sandı', `${p.name}, ${n} kez başkasının kafasına basıp yükseldi.`, p);
    ({ p, n } = most('s_cekti')); if (n > 2) add(2.2 + n * 0.25, 'Paçadan tuttu, bırakmadı', `${p.name}, ${n} kişiyi ayağından çekti.`, p);
    ({ p, n } = most('s_ilk')); if (n > 1) add(2 + n, 'Zemin katın sadık sakini', `${p.name}, ${n} turda ilk ıslanan oldu.`, p);
    ({ p, n } = most('s_sikti')); if (n > 2) add(2 + n * 0.4, 'Ben ıslandım, siz de ıslanın', `${p.name}, sudan ${n} isabet kaydetti.`, p);
    ({ p, n } = most('s_cati')); if (n) add(2.4 + n, 'Çatıda ilk çay', `${p.name}, çatıya ${n > 1 ? `${n} kez ` : ''}herkesten önce vardı.`, p);
    add(0, 'Baskının bilançosu', `${all('s_basti')} kafaya basıldı, ${all('s_cekti')} paça çekildi.`);
  },
  lead: (a, b) => ({ title: 'Çorabı bile kuru', text: `${a.score} puanla birinci. ${b ? `${b.name} ${b.score} puanda kaldı.` : ''}` }),
};
