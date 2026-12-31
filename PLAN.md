# Plan

Sırayla gidilir. Her iş önce oyundan ayrı, oynanır bir örnek olarak yapılır (küçük işler hariç), beğenilirse oyuna girer. Biten iş test edilir, commitlenir, pushlanır; onay gelmeden sıradakine geçilmez.

## Sıradaki işler

1. [x] **Hanın alt katı: kumarhane.** Oyunda. Rulet, 21, poker, barbut, salyangoz yarışı, uçurtma ve talih makinesi var. Müziği Kadife, Avize ve İpek; üçü sırayla çalar.
2. [x] **Emanet** (PvP). Oyunda, PvP türünün altında.
3. [x] **Hisar Nöbeti** (strateji). Oyunda, strateji türünün altında.
4. [x] **Hasımlar** (PvP). Oyunda, PvP türünün altında.
5. [x] **Divan** (strateji). Oyunda, strateji türünün altında.
6. [x] **Çevirme** (yarış). Oyunda, yarış türünün altında.
7. [x] **BALL-LAW adı ve LAW seçeneği.** Oyunda, düğmesi lobideki adın "LAW" parçası.
8. [x] **Her modun kendi menüsü.** Oyunda (aşağıda).
9. [ ] **Lobi türleri.** Futbol ve SUMO kendi başına tür olmaktan çıkar (aşağıda).
10. [ ] **Maç kaydı** (aşağıda).
11. [ ] **Yasa destesi** (aşağıda).
12. [ ] **Oyun gecesi finali** (aşağıda). Önce örnek olarak yapılır.
13. [ ] **Yeni ve farklı oyunlar.** Hangileri olacağı seçilmedi. Yeni türlerin altına gelirler.

## Lobi türleri

- Tek oyunluk tür kalmaz, yeni oyunlar geniş türlerin altına eklenir.
- **Spor:** GECE DERBİSİ buraya geçer, "Futbol" kalkar.
- **SUMO:** "Meydan" kalkar, SUMO ona uygun bir türe geçer. Öneri: **Parti** (kısa, itiş kakış, tek ekranlık oyunlar). Adı onay bekliyor.
- PvP, Strateji ve Yarış aynı kalır.

## Maç kaydı

- Her maçın modu, süresi, oyuncu ve bot sayısı, LAW'ın açık olup olmadığı, kazananı, yazılan yasaları ve oyundan çıkanlar yazılır.
- Oyunu açan bilgisayarda, `veri/` içinde durur; hiçbir yere gönderilmez, git'e girmez.
- Amacı denge ayarını tahminle değil gerçek maçlarla yapmak.
- Oyuncu adlarının yazılıp yazılmayacağı onay bekliyor.

## Yasa destesi

- Oda sahibi lobide, maç başlamadan kart çıkarır ya da hazır bir deste seçer (örneğin Sakin, Kaos).
- Her modun kartları ayrı olduğundan deste de moda göre tutulur. Yasa yazarken seçenek kalacak kadar kart hep açık kalır.
- LAW kapalıyken görünmez. Maç başlayınca kilitlenir.

## Oyun gecesi finali

- Gecenin son maçından sonra oynanan kısa bir kapanış: puan tablosunda önde olana karşı herkes.
- Şu an gece yalnızca puan tablosuyla bitiyor.
- Finalin gecenin birincisini değiştirip değiştirmeyeceği onay bekliyor.

## Yeni çeşitler

Çeşitler lobideki türlerin altında durur. Her biri yeni bir his getirmeli ve yasalar kapalıyken de oynanmalı.

### Emanet
- Tik tak eden bir çanta elden ele geçer, ne zaman patlayacağını kimse bilmez.
- Taşıyan yavaşlar, yalnızca tabanca kullanır, çantayı takım arkadaşına atabilir.
- Çanta kimin yarısında patlarsa o takım turu kaybeder.
- Yasayı, kaybeden takımdan çantaya son dokunan yazar.
- Yaparken eklenenler: çanta 25 ile 70. saniye arasında patlar; düşen 5 saniyede döner, turu yalnızca çanta bitirir; taşıyanı herkes görür; atılıp çarpan çantayı düşürtür; alan 0,8 saniye geçmeden atamaz.
- Oyuna girerken eklenenler: silah her tur bedava seçilir, para yalnızca rüşvet, tahmin ve dava içindir; iki yeni kart var (Çantayı alan, Çantayı atan); çantaya kimse dokunmazsa tur sayılmaz.
- PvP'nin silah dengesine dokunulmaz.

### Hisar Nöbeti
- Herkes aynı taraftadır (en çok 8 kişi), kaleyi dalga dalga gelen bot ordularına karşı savunur.
- Kapısı ilk düşen, sonraki nöbet için yasa yazar.
- Yaparken eklenenler:
  - Kişi sayısı kadar kapı vardır, herkesin bir kapısı olur. Gece akşamdan sabaha altı nöbettir, aralarda 15 saniye soluk alınır.
  - Düşman ortadaki sancağın çevresinde kalabalık kalırsa sancak iner. Dibe inerse kale düşer.
  - Düşman karanlıkta gelir, ışığa girene kadar yalnız meşalesi görünür. Bazı meşaleler boştur.
  - Kapısını açıp kapatır, önüne zift döker, yardım çanını çalar. Emirler ulaksız gider.
  - Surdaki okçu kendi surunun dibini vuramaz; orayı zift temizler, komşunun okçusu yandan vurur.
  - Kırılan kapının yanındaki sur da çöker. Her nöbetten sonra üç takviyeden biri seçilir.
- Oyuna girerken eklenenler:
  - 15 "kim", 11 "ne olur" kartı. Yasa düşmanı da oyuncuları da bağlar, aynı düşman bölüğüne nöbette bir kez işler, son nöbette etkisi iki katına çıkar.
  - Herkes birlikte kazanır ya da kaybeder. Ulufe rüşvet, tahmin ve dava içindir.
  - Zorluk lobide gece seçilerek belirlenir: Sakin, Uzun, Kanlı.
  - Üç kişiden azsa boş kapıları kalenin nöbetçileri tutar; çıkanın kapısını bot tutar, sonradan gelen onu alır.

### Hasımlar
- Herkes tek başınadır ve gizli bir hedefi vardır.
- Hedefini vurmak 3, başkasını vurmak 1 puandır. Düşen yeniden doğar.
- Sonuncu yasa yazar.
- Yaparken eklenenler:
  - Avcın nişanını sana çevirince başının üstünde bir göz açılır. Kim olduğunu söylemez.
  - Hedefinin yeri 12 saniyede bir ihbar edilir.
  - Hedefini vuran yenisini alır, başkasının hedefi değişmez. Puanlar ve kimin kimi vurduğu herkese açıktır.
  - Düşen 3 saniyede, kimsenin görmediği bir yerde döner. Tur 90 saniye, maç 5 tur; puanlar toplanır.
  - Eşitlikte az düşen öndedir.
- Oyuna girerken eklenenler:
  - Para yoktur; rüşvet, tahmin ve dava puanla ödenir. Silah her tur bedava seçilir.
  - Yasası başkasını düşüren 1 puan alır, turda en çok 3.
  - Üç yeni kart var: Hedefini vuran, Ensesi karıncalanan, Puanı en yüksek olan.
  - Dörtten az kişide eksiği maç boyunca bot tamamlar, yoksa herkes kimin hedefi olduğunu bilir.
  - Tur sonunda peşine kimlerin düştüğü açıklanır. Son vuruş tekrarı yoktur, tur süreyle biter.
- PvP'nin silah dengesine dokunulmaz.

### Divan
- Herkes ayrı bir paşadır.
- Emirler kapalı zarfla aynı anda verilir. Söz vermek de sözünden dönmek de serbesttir.
- Yaparken eklenenler:
  - Yuvarlak masa: her paşanın önünde kalesi ve bir köyü, içeride sahipsiz topraklar, ortada Payitaht vardır.
  - Maç beş mevsim, her mevsimde iki divan. Divanda üç emir ve üç mektup hakkı vardır, 40 saniye düşünülür.
  - Kalabalık olan alır, birlikte saldıranların askeri toplanır. Kale alınmaz, yağmalanır; böylece kimse oyundan düşmez.
  - Tutulan söz iki tarafa 1 altın getirir. Sözünden dönen, karşısındakinin yarısını gafil avlar ama bütün masa öğrenir.
  - Kimin kime yazdığı görünür, içi görünmez.
- Oyuna girerken eklenenler:
  - 15 "kim", 13 "ne olur" kartı. Yasayı mevsimde en az kazanan yazar.
  - Puan hazinedeki altındır; rüşvet, tahmin ve dava da ondan ödenir.
  - Dört kişiden azsa bot oturur; çıkanın paşasını bot oynar, sonradan gelen o koltuğu alır.
  - Maç sonunda herkesin kaç sözünü tuttuğu ve kaçından döndüğü açıklanır.

### Çevirme
- Bir kişi zabıta olur, dolmuşları kovalar.
- Yaparken eklenenler:
  - Tek yol yerine açık bir semt: sekiz durak, meydan, pazar sokakları, sahil. Kamera hep kuzeye bakar.
  - Altı koltuk, dört ayakta yer. Ayakta yolcu daha çok para, yakalanınca 30₺ ve kişi başına 15₺ ceza.
  - Dolmuş **Boşluk** ile yolcularını çöktürür, zabıta sokağa çevirme kurar.
  - Gece 80 saniye. Herkes bir gece zabıta olur, en az dört gece oynanır.
- Oyuna girerken eklenenler:
  - 14 "kim", 13 "ne olur" kartı. Yasayı gecenin en az kazananı yazar, zabıtayı da bağlar.
  - Dörtten azsa bot tamamlar; sonradan gelen için gece eklenir, o da zabıta olur.
  - Kopanın aracını bot sürer.

## BALL-LAW adı ve LAW seçeneği

- Oyunun adı her yerde **BALL-LAW** olur.
- LAW varsayılan açıktır. Oda sahibi yalnızca lobide değiştirir, maç başlayınca kilitlenir, oyun gecesinin tamamında geçerlidir.
- Düğmesi adın "LAW" parçasıdır; kapanınca ad "BALL" kalır.
- Kapalıyken yasa yazma, rüşvet, dava ve gizli madde yoktur. Hayalet bahsi kalır.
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
- Hesaplar, unvanlar, ilk maç ipuçları

## Bitenler

- [x] Bütün modları baştan sona oynatan deneme (`npm run deneme`)
- [x] İlk maç ipuçları ve FERMAN'da hazır ordu
- [x] Denge ölçümü
- [x] Lobide türlere ayrılmış oyunlar
- [x] YOL ÇALIŞMASI
- [x] On unvan
- [x] SUMO'da Aşırma
