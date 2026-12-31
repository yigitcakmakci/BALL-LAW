// MİNYATÜR GOLF'ün sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { SHOTS, WORTH } from './rules.js';

export default {
  hint: 'Hepiniz aynı anda vurursunuz, toplar çarpışır', call: "GOLF'e", sign: ['MİNYATÜR GOLF', '#2f8f4a'], paper: 'Çimen Postası', go: 'Nişan al',
  place: 'Çay bahçesi', points: [[`+${WORTH[0]}`, 'ilk vuruşta girene'], [`+${WORTH[1]}`, 'ikincide'], [`+${WORTH[2]}`, 'üçüncüde'], [`+${WORTH[3]}`, 'dördüncüde'], [`+${WORTH[4]}`, 'sonra girene']],
  note: (rounds) => `Çay bahçesi, ${rounds} çukur`, touch: null, writer: 'Çukuru sonuncu bitirdin.', none: 'Çukuru sonuncu bitiren, ilk yasayı yazar.',
  keys: { desk: [[['Fareyi çek'], 'Bas, geriye çek, bırak'], [['Yeniden bas'], 'Nişanını değiştir'], [[], 'Sonuncu yasa yazar, engel koyar']], phone: [[['Parmağını çek'], 'Bas, geriye çek, bırak'], [['Yeniden bas'], 'Nişanını değiştir']] },
  how: [
    ['Vuruş', 'Sapan gibi: ekranın neresine istersen bas, geriye çek, bırak. Ne kadar çekersen o kadar sert gider.'],
    ['Birlikte', 'Herkes nişan alınca ya da süre dolunca bütün toplar aynı anda yola çıkar. Toplar çarpışır: birini iter, kendini çukura düşürebilirsin.'],
    ['Çukur', `Çok hızlı geçen top girmez, dudaktan döner. Bir çukurda en çok ${SHOTS} vuruş var; son kişi kalınca çukur kapanır.`],
    ['Puan', `İlk vuruşta giren ${WORTH[0]}, ikincide ${WORTH[1]}, üçüncüde ${WORTH[2]}, dördüncüde ${WORTH[3]}, sonrakiler 1 puan. Suya düşen bir vuruş ceza alır.`],
    ['Engel', 'Sonuncu olan, sıradaki çukura bir engel koyar: kum, su, tampon, değirmen, vantilatör ya da mıknatıs. Koyulan engel maç bitene kadar her çukurda aynı yerde durur.'],
    ['Yasalar', 'Sonuncu yasayı da yazar. Yasaların çoğu sıradaki vuruşu bozar: gülle, falso, buz, görmeden vuruş.'],
  ],
  tips: [
    { id: 'gf-cek', on: ['playing'], when: (s) => s.aims, done: (s) => s.shot > 0, text: 'Sapan gibi: bas, geriye çek, bırak.' },
    { id: 'gf-guc', on: ['playing'], when: (s) => s.aims && s.shot === 1, text: 'Çok hızlı giden top çukura girmez, son vuruşta yumuşak ol.' },
  ],
  row: (q) => (!q.vurus ? '' : q.girdi ? `${q.vurus} vuruşta` : `${q.vurus}. vuruş`),
  sheet: { title: (n) => `${n}. çukur`, last: 'Son çukur', sub: (r, name) => `Sonuncu: ${name(r.rows.at(-1).id)}${r.last ? '' : '. Sıradaki çukura engeli o koyacak'}`, cols: [['vurus', 'vuruş'], ['girdi', 'çukur', (v, r) => (v ? 'girdi' : `${r.uzak} karış kaldı`)]] },
  final: (p) => `${p.wins} çukurda birinci`,
  news({ most, all, add }) {
    let { p, n } = most('g_tek'); if (n) add(4 + n * 2, 'Bir vuruş yetti', `${p.name}, ${n > 1 ? `${n} çukuru` : 'çukuru'} tek vuruşta buldu.`, p);
    ({ p, n } = most('g_carpti')); if (n > 2) add(2 + n * 0.3, 'Golf değil, bilardo', `${p.name}, ${n} kez başkasının topuna çarptı.`, p);
    ({ p, n } = most('g_dudak')); if (n) add(2 + n, 'Dudaktan döndü', `${p.name}, çukurun kenarından ${n > 1 ? `${n} kez ` : ''}geri geldi.`, p);
    ({ p, n } = most('g_su')); if (n) add(2 + n * 1.2, 'Topu balıklara attı', `${p.name}, ${n > 1 ? `${n} kez ` : ''}suya vurdu.`, p);
    ({ p, n } = most('g_koydu')); if (n) add(2.2 + n, 'Bahçeye el attı', `${p.name}, sahaya ${n} engel koydu, kaldırmaya yanaşmıyor.`, p);
    ({ p, n } = most('g_ittirildi')); if (n) add(3 + n, 'Komşu soktu', `${p.name}, vurmadan çukura girdi.`, p);
    add(0, 'Bahçenin bilançosu', `${all('g_vurus')} vuruş yapıldı, ${all('g_girdi')} top çukuru buldu.`);
  },
  lead: (a, b) => ({ title: 'Çimenin efendisi', text: `${a.score} puanla birinci. ${b ? `${b.name} ${b.score} puanda kaldı.` : ''}` }),
};
