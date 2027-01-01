# Plan

Sırayla gidilir. İşler doğrudan oyuna yapılır, ayrı örnek hazırlanmaz. Biten iş test edilir, commitlenir, pushlanır, sıradakine geçilir.

## Sıradaki işler

1. [x] **Hanın alt katı: kumarhane.** Oyunda. Rulet, 21, poker, barbut, salyangoz yarışı, uçurtma ve talih makinesi var. Müziği Kadife, Avize ve İpek; üçü sırayla çalar.
2. [x] **Emanet** (PvP). Oyunda, PvP türünün altında.
3. [x] **Hisar Nöbeti** (strateji). Oyunda, strateji türünün altında.
4. [x] **Hasımlar** (PvP). Oyunda, PvP türünün altında.
5. [x] **Divan** (strateji). Oyunda, strateji türünün altında.
6. [x] **Çevirme** (yarış). Oyunda, yarış türünün altında.
7. [x] **BALL-LAW adı ve LAW seçeneği.** Oyunda, düğmesi lobideki adın "LAW" parçası.
8. [x] **Her modun kendi menüsü.** Oyunda (aşağıda).
9. [x] **Lobi türleri.** Oyunda: Parti, PvP, Strateji, Yarış, Spor.
10. [x] **Maç kaydı** (aşağıda).
11. [x] **Yasa destesi** (aşağıda).
12. [x] **Oyun gecesi finali** (aşağıda).
13. [x] **Yedi yeni oyun** (aşağıda).
14. [x] **Mahallenin sesi** (aşağıda).

## Lobi türleri

- Tek oyunluk tür kalmaz, yeni oyunlar geniş türlerin altına eklenir.
- **Parti:** kısa, itiş kakış, tek ekranlık oyunlar. SUMO burada.
- **Spor:** GECE DERBİSİ burada.
- PvP, Strateji ve Yarış aynı kalır.

## Maç kaydı

- Her maçın modu, süresi, oyuncu ve bot sayısı, LAW'ın açık olup olmadığı, kazananı, yazılan yasaları ve oyundan çıkanlar yazılır.
- Oyunu açan bilgisayarda, `veri/` içinde durur; hiçbir yere gönderilmez, git'e girmez.
- Amacı denge ayarını tahminle değil gerçek maçlarla yapmak.
- Oyuncu adı yazılmaz, yalnızca sayılar ve "1. oyuncu, 2. oyuncu" sırası tutulur. Oyunda hiçbir yerde görünmez.
- Dosya `veri/maclar.jsonl`, mod mod özeti `npm run kayit`. Elle yazılan yasanın metni de tutulmaz.

## Yasa destesi

- Oda sahibi lobide, maç başlamadan kart çıkarır ya da hazır bir deste seçer (örneğin Sakin, Kaos).
- Her modun kartları ayrı olduğundan deste de moda göre tutulur. Yasa yazarken seçenek kalacak kadar kart hep açık kalır.
- LAW kapalıyken görünmez. Maç başlayınca kilitlenir.
- Her türden en az beş kart açık kalır. Hazır desteler yalnızca "ne olur" kartlarını ayırır (`public/deck.js`).

## Oyun gecesi finali

- Gecenin son maçından sonra oynanan kısa bir kapanış: puan tablosunda önde olana karşı herkes.
- Önde olan tacı takar, 60 saniye korumaya çalışır. Ötekiler atılıp taş söker; taşlar biterse taç en çok sökene geçer.
- Taş sayısı rakip sayısına ve puan farkına göredir. Botlarla ölçüldü: fark küçükken önde olan maçların %46-73'ünde, fark büyükken %79-93'ünde birinci kaldı.
- Önde olan çıkmışsa ya da gece erken bitirilirse final oynanmaz; bozulan final tabloyu değiştirmez. Finalde yasa yoktur.
- Final gecenin birincisini değiştirebilir: önde olan avantajlı başlar, kaybederse birinciliği de kaybeder.

## Yedi yeni oyun
Hepsi 2-8 kişi oynanır, eksiği bot tamamlar, LAW kapalıyken de oynanır. Sırayla oyuna eklenir:

1. [x] **Kalabalık** (parti). Pazar yerinde herkes mahalleliye benzer. Gizli işlerini mahalleli gibi davranarak bitirirsin, kuşkulandığını gösterirsin. İlk yakalanan yasa yazar.
2. [x] **Tek Kepenk** (parti). Birlikte bir büfe işletilir. Siparişler yağar, tost yanar, tüp biter. Kasa ortaktır ama en çok bahşişi alan kazanır.
3. [x] **Kirli Çamaşır** (parti). Herkes aynı resme bir çizgi ekler, yalancı ne çizildiğini bilmez.
4. [x] **Son Kat** (parti). Su yükselen apartmanda yukarı kaçılır. Omza basılır, ayaktan çekilir. İlk ıslanan yasa yazar.
5. [x] **Yakartop** (spor). İki takım, üç top. Vurulan kenara geçer, oradan top atarak geri dönebilir.
6. [x] **Minyatür Golf** (spor). Herkes aynı anda vurur, toplar çarpışır. Her çukurun sonuncusu sahaya kalıcı bir engel koyar.
7. [x] **Kaçak Kat** (strateji). Herkes aynı arsaya sırayla kat çıkar. Çalınan malzeme binayı eğer. Bina kimin sırasında yıkılırsa yasayı o yazar.

Ortak iskelet `public/parti/` ve `server/parti.js` içindedir; yeni oyun kendi klasörünü ve oradaki listelere birer satır ekler.

## Mahallenin sesi

Amaç, esprileri oyunun değil masadakilerin yapması. Hepsi oyunda:

- **Yasanın sahibi:** yazan yasaya ad koyar; yasası birini düşürünce adı yere mühür olur, kendini düşürürse "KENDİ YASASI" basılır.
- **Ağız yasaları ve tutanak:** "Gülen yanar" gibi söze konan yasalar, tur sonunda masanın oyu.
- **Örf:** maç sonunda çoğunluğun seçtiği yasa o oyunda kalır, yalnızca mahkeme kaldırır.
- **El Kızartmaca:** yasa yazılırken karta el konur, yazan vurur.
- **Nara:** düşerken çıkan kendi sesin; birinci, sonuncunun sesini kaydeder.
- **Gazete:** fotoğraf, tekzip, her haberin birkaç ağzı.
- **Son an:** parti oyunlarında turu bitiren hareket cetvelden önce tamamlanır.
- **Düşüş (SUMO):** boşlukta asılı kalma, tepki veren yüzler, tribünden terlik.
- **Ayakla oylama:** gecenin sıradaki oyunu meydandaki halkalarda seçilir.
- On yeni unvan.

Sonraya kalanlar: rüşvetle istenen torpil ("beni hariç tut"), "yasası birini yakalayan" kartı, şikâyet kutusu, gecenin birincisine mahallede tabela.

## BALL-LAW adı ve LAW seçeneği

- Oyunun adı her yerde **BALL-LAW** olur.
- LAW varsayılan açıktır. Oda sahibi yalnızca lobide değiştirir, maç başlayınca kilitlenir, oyun gecesinin tamamında geçerlidir.
- Düğmesi adın "LAW" parçasıdır; kapanınca ad "BALL" kalır.
- Kapalıyken yasa yazma, rüşvet, dava ve gizli madde yoktur. Bahis kalır.
- Yasasız maç kısa sürer: SUMO 10 yerine 6 tur, SON DURAK 5 yerine 3 sefer.

## Menülerin kılığı

Lobi, yasa yazma, mahkeme, maç sonu, anayasa ve itiraz panosu her modda başka bir nesnedir (`public/kilik.css`). İskelet ortaktır, yeni mod eklenince ona da bir kılık yazılır.

| Mod | Pano | Yasa kartları | Mahkemede oy | Kürsü |
|---|---|---|---|---|
| SUMO | Panayır çadırı | Oval minder ve bilet | Oval minder | Güreş minderi |
| SON DURAK | Dolmuşun önü, LED tabela | Yırtma bilet, iki sütun | Kapı düğmeleri | Durağa yaklaşan üç dolmuş |
| ÇEVİRME | Tepe lambası ve bariyer | Trafik levhaları | DUR ve GEÇ levhası | Damalı basamaklar |
| GECE DERBİSİ | Kireç çizgili saha | Sarı ve kırmızı kart, karşılıklı dizilir | Kırmızı ve sarı kart | Formalı takım |
| YOL ÇALIŞMASI | Mavi pafta | Yok | Yok | Toprak yığınında kepçeler |
| HİSAR NÖBETİ | Taş sur, meşaleler | Kemerli pencereler | Kemerli kapılar | Surdaki kadro |
| DİVAN | Kilim ve saçakları | Yan yana altı mektup | Mum mühürler | Yuvarlak masa |
| PvP, EMANET, HASIMLAR | Suç masası (değişmedi) | Fotoğraf, bagaj etiketi, "aranıyor" ilanı | Sorgu odası düğmeleri | Olay dosyası (değişmedi) |
| FERMAN | Otağ ve tomar (değişmedi) | Değişmedi | Kemerli kapılar | Kitap (değişmedi) |

## FERMAN dengesi (uygulandı)

Botlarla ölçüldü. Yüzdeler birkaç yüz savaşlık örneklerdir, birkaç puan oynayabilir. Birlik eklemeli ölçümler itişme düzeltmesinden önce alındı.

| Bulgu | Yapılan | Sonuç |
|---|---|---|
| Okçu parasına göre fazla güçlü | Atışı 4,8'den 3,4'e indi | Orduya eklenen okçu %86 yerine %82 kazandırıyor (mızraklı %74): hâlâ biraz önde |
| Topçu parasını çıkarmıyor | Doldurma süresi 12 saniyeden 6'ya indi | Topçu eklemek mızraklı eklemeye yaklaştı (%70'e karşı %74) |
| "Topçu desteği" ordusu çok kaybediyor | Yerine topçusuz "Okçu perdesi" geldi, "Mühendis işi" kuradan çıktı | Okçu perdesi %60 kazanıyor, biraz önde |
| İhalede fil dışındakiler tabanına değmiyor | Tabanlar: fil 220, şahi top 80, deliler 90, mehter 80 | İhale gerçek oyuncularla denenmedi |
| Aynı orduyla sol taraf %60 kazanıyor | Askerlerin vuruş ve itişme sırası her adımda dönüyor; asıl neden itişmeydi | Sol taraf %46 (360 savaş) |

HİSAR NÖBETİ okçu ve topçunun eski sayılarıyla oynanır (`KEPT`), onun dengesi değişmedi.

GECE DERBİSİ ve PvP'nin sayılarına dokunulmaz.

## Geri bildirim bekleyenler

Arkadaşlarla oynandıkça bakılacak, sorun çıkarsa öne alınır:

- Mahallenin sesi: ağız yasalarının hangileri tutuyor, şaplağın süresi, meydan oylamasının 24 saniyesi, naranın gerçek telefonlarda ve Discord'la yankısı
- SUMO: Aşırma'nın gücü, panayır havası
- YOL ÇALIŞMASI: parça koyma süresi, kepçeyle kaldırılma, yasasız olması
- GECE DERBİSİ
- PvP: vuruş hissi, iki köşeye ayrılan göstergeler
- FERMAN: sarsılma ve "ölümüne diren" emri, yeni fiyatlar ve ihale tabanları
- LAW kapalı maçların uzunluğu, menülerin yeni kılıkları
- Mahalle, geniş kamera
- EMANET: tur süresi, çantanın hızı, bedava silah
- HİSAR NÖBETİ: gecenin zorluğu, takviyeler, yasaların gücü
- HASIMLAR: hedef ve başkası için puanlar, gözün hassaslığı, ihbarın sıklığı
- DİVAN: düşünme süresi, sözün getirdiği altın, üç emrin yetip yetmediği
- ÇEVİRME: cezanın büyüklüğü, zabıtanın hızı, gecenin süresi
- KALABALIK: göstermenin bekleme süresi, işlerin uzunluğu, botların ne kadar kuşkulandığı
- TEK KEPENK: siparişlerin sıklığı, kasanın hedefi, omzun beklemesi
- KİRLİ ÇAMAŞIR: çizgi ve oylama süreleri, kelimelerin zorluğu
- SON KAT: suyun hızı, ayaktan çekmenin menzili
- YAKARTOP: topun hızı, tutma aralığı, can sayısı
- MİNYATÜR GOLF: vuruşun gücü, sahaların zorluğu, engellerin çokluğu
- KAÇAK KAT: vincin hızı, malzemenin payı, binanın kaç kat dayandığı
- Torba (Ne çıkarsa, bir tür, illa bir oyun): adlar, sıra ve hangi oyunun ne sıklıkta çıktığı
- Dolmuşun beklemesi: 10 sn, E ile hemen biniş
- Gece finali: taş sayısı, atılışın beklemesi, süre
- Yasa destesi: hazır destelerin içeriği
- Hesaplar, unvanlar, ilk maç ipuçları

## Bitenler

- [x] Bütün modları baştan sona oynatan deneme (`npm run deneme`)
- [x] İlk maç ipuçları ve FERMAN'da hazır ordu
- [x] Denge ölçümü
- [x] Lobide türlere ayrılmış oyunlar
- [x] YOL ÇALIŞMASI
- [x] Yirmi unvan
- [x] SUMO'da Aşırma
