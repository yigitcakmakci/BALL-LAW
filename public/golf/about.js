// MİNYATÜR GOLF'ün sözleri: lobi, tarif, ipuçları, cetvel, gazete.
import { SHOTS, WORTH } from './rules.js';

export default {
  hint: 'Hepiniz aynı anda vurursunuz, toplar çarpışır', call: "GOLF'e", sign: ['MİNYATÜR GOLF', '#2f8f4a'], paper: 'Çimlere Basmayınız', go: 'Nişan al',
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
  news({ line, all, add }) {
    line('g_tek', 1, 4, 2, (w, n) => [['Erken paydos etti', `${w} ${n} çukurda ikinci vuruşa kalmadı.`], ['Metreyle gelmiş', `${w} ${n > 1 ? `${n} çukuru` : 'çukuru'} tek vuruşta buldu.`]]);
    line('g_carpti', 3, 2, 0.3, (w, n) => [['Golf değil, bilardo', `${w} ${n} kez başkasının topuna vurdu.`], ['Karambol', `${w}, ${n} top.`]]);
    line('g_dudak', 1, 2, 1, (w, n, kez) => [['Çukur küçükmüş', `${w} kenarından ${kez}döndü.`], ['Girdi diye sevindi', `${w} ${kez}erken bağırdı, top çıktı.`]]);
    line('g_su', 1, 2, 1.2, (w, n, kez) => [['Topu balıklara attı', `${w} ${kez}suya vurdu.`], ['Havuza dilek tuttu', `${w}, suda ${n} top.`]]);
    line('g_koydu', 1, 2.2, 1, (w, n) => [['Bahçeye el attı', `${w} sahaya ${n} engel koydu, kaldırmaya yanaşmıyor.`], ['Peyzajdan anlıyormuş', `${w}, ${n} engel.`]]);
    line('g_ittirildi', 1, 3, 1, (w) => [['Komşu sağ olsun', `${w} vurmadan çukura girdi.`], ['Benim top nerede', `Arkadan çarpmışlar. ${w} çukurda buldu.`]]);
    if (all('g_vurus') > 50) add(null, 0, ['Çimi yeniden ekecekler', `${all('g_vurus')} vuruş, giren ${all('g_girdi')} top.`]);
  },
  lead: (a) => [['Bahçıvan şikâyetçi', `${a.score} puan.`], ['Topu misket sandı', `${a.score} puan. Mahalleden kalma alışkanlık.`], ['Sopayı kimseye vermedi', `${a.score} puan.`]],
};
