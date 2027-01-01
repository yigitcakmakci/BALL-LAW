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
  news({ line, all, add }) {
    line('s_basti', 4, 2, 0.2, (w, n) => [['Komşu kafasını merdiven sandı', `${w} ${n} kez basıp çıktı.`], ['Asansör bozuktu', `${w}, ${n} kafa.`], ['Kusura bakma komşu', `${w} bunu ${n} kez söyledi, basarken.`]]);
    line('s_cekti', 3, 2.2, 0.25, (w, n) => [['Aşağıdan bir şey isteyecekmiş', `${w} ${n} kez birini ayağından çekti.`], ['Paçadan tuttu, bırakmadı', `${w}, ${n} paça.`]]);
    line('s_ilk', 2, 2, 1, (w, n) => [['Kira ucuz, zemin kat', `${w} ${n} turda ilk ıslanan.`], ['Mayoyla gelmiş', `${n} tur, ilk giren ${w}.`]]);
    line('s_sikti', 3, 2, 0.4, (w, n) => [['Ben ıslandım, siz de ıslanın', `${w}, sudan ${n} isabet.`], ['Balkon yıkıyormuş', `${w} ${n} kez tutturdu.`]]);
    line('s_cati', 1, 2.4, 1, (w, n, kez) => [['Anteni düzeltmeye çıkmış', `${w} çatıya ${kez}herkesten önce vardı.`], ['Çatıda ilk çay', `${w} içti${n > 1 ? `, ${n} kez` : ''}.`]]);
    if (all('s_basti') > 15) add(null, 1, ['Yönetimden duyuru', `Kafaya basmak yasaktır. Bu maç ${all('s_basti')} kez basıldı.`]);
  },
  lead: (a) => [['Çorabı bile kuru', `${a.score} puan.`], ['Aidatı o ödüyor', `${a.score} puan. Söz hakkı da onun.`], ['Manzara onun', `${a.score} puan, en üst kat.`]],
};
