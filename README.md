# Kaybeden Kural Koyar

Tarayıcıda oynanan, 2-8 kişilik parti oyunu. Her turun kaybedeni, maçın sonuna kadar geçerli bir yasa ekler. Sonunda ortada kimsenin anlamadığı bir Anayasa kalır.

Modu lobide oda sahibi seçer:

- **SUMO:** Rakiplerini mühürden aşağı it. İlk düşen yasa yazar, maç 10 tur sürer.
- **PvP Arena:** İki takım, silahlar ve para. 6 tur alan takım kazanır.

## Arkadaşlarla oynamak

1. Bir kez cloudflared kur (hesap gerekmez): `winget install --id Cloudflare.cloudflared`
2. `baslat.bat` dosyasına çift tıkla. Oyun tarayıcında açılır.
3. Oda kur. Davet linki bir dakika kadar içinde hazır olur; lobide görününce arkadaşlarına at.

Siyah pencere açık kaldığı sürece oyun çalışır. Link her başlatışta değişir. Tek başına denemek için lobiden bot ekleyebilirsin.

Herkes rengini lobide seçer, bir rengi yalnızca bir kişi alabilir.

## Yasalar

Yasa, bir "kim" ve bir "ne olur" kartından oluşur. Her modun kendi kartları vardır: SUMO'da 12'şer, PvP Arena'da 12 ve 13. PvP'de aşağıdaki ödül ve cezalar puan yerine parayla ödenir (1 puan = 500₺).

- **Gizli madde:** Bazı yasaların kimi tetiklediği karalanır, yalnızca yazan bilir. Yasanın yanındaki "Tahmin et" ile her tur bir tahmin yapılır, ilk bilen 2 puan alır.
- **Anayasa Mahkemesi:** Herkes maçta bir kez, başkasının yasasına "İtiraz et" ile dava açabilir. Oyu taraf olmayanlar verir (tarafsız insan yoksa botlar), 10 saniye sürer. Çoğunluk isterse yasa kalkar; yoksa davayı açan 2 puan kaybeder.
- **Rüşvet:** Yasa yazılırken diğerleri bir karta dokunup "olsun" ya da "olmasın" diye en çok 3 puan teklif eder. Yazan yalnızca birini kabul edebilir; puan hemen geçer, yasa anlaşmaya uymak zorunda kalır. Yazan botsa en yüksek teklifi alır.
- **Hayalet bahsi (SUMO):** Düşen, turda bir kez sıradaki düşecek kişiye oynar. Bilirse 2 puan, yalnız iki kişi kaldıysa 1 puan alır. Düşüşten önceki son saniyede oynanan bahis sayılmaz, hak geri verilir.

## PvP Arena

- **Takımlar:** İktidar ve Muhalefet. Lobide herkes takımını değiştirebilir, oda sahibi karıştırabilir. Bir turu, son ayakta kalan takım alır.
- **Alışveriş:** Her tur 25 saniyelik mağazayla başlar, herkes "Hazırım" derse beklenmez. Tabanca bedavadır. Hayatta kalan, eşyalarını sonraki tura taşır. Eleme, tur galibiyeti ve mağlubiyet para kazandırır; üst üste kaybeden daha çok alır.
- **Görüş:** Yalnızca takımının gördüğü düşman ekrana gelir. Görülmeyenin yeri tarayıcıya hiç yollanmaz, yani hileyle de açılmaz. Silah sesi yerini kabaca belli eder. Sis görüşü keser, flaş ona bakanı kör eder.
- **Mürekkep:** 50. saniyeden sonra harita kenarlardan daralır, dışarıda kalan can kaybeder.
- **Yasa:** Turu kaybeden takımdan ilk düşen yazar, iki takımı da bağlar. Örnek: "Şarjör değiştiren bomba bırakır".
- **Haritalar:** Adliye, Arşiv, Meydan. Kutuların üstündeki harf ve numara yer tarif etmek içindir ("B3'ün arkasında").
- 5-5 olursa son tur karar turudur, yasaların etkisi iki katına çıkar.

## SUMO arenaları

İlk tur düz arenada oynanır. Kalan turların yarısı kadarında farklı bir arena gelir, geri sayımda adı yazar:

- **Ortası delik (çay bahçesi):** Dışarıdan da ortadan da düşülür.
- **İki adalı (Boğaz):** Oyuncular iki adaya bölünür, aradaki köprü dardır. En az 4 kişi gerekir.
- **Dönen (lunapark):** Zemin üstündekileri, bombaları ve buz izlerini sürükler, dışa doğru savurur.

Tribündeki her seyirci bir oyuncuyu tutar ve onun renginde atkı takar. Çarpışmalar sürdükçe heyecanlanırlar; tuttukları düşünce üzülürler.

## Müzik

Müzik ilk tıklamada başlar, sol üstteki **Müzik** düğmesinden kapatılır, sesi ve müzik seti değiştirilir. İki set var: **Mahalle** (klarnet, darbuka, saz) ve **Voltaj** (elektro gitar, synth, elektronik davul). Seçim yalnızca kendi bilgisayarını etkiler. SUMO müziği tribün coştukça hızlanır ve her yasada bir çalgı daha katılır. PvP Arena'da çatışma başlayınca susar gibi olur, mürekkep daraldıkça gerilir.

## Resmî Gazete

Maç bitince manşet ve haberler çıkar: yılın rüşvetçisi, en ölümcül yasa, kan davası... Hepsi maçta tutulan sayılardan yazılır. "Görseli kopyala" ile sohbete yapıştırılır, "Görseli indir" ile PNG olarak kaydedilir.

## Ping

Davet linki Cloudflare üzerinden dolaşır ve tek başına yaklaşık 100 ms ping demektir. Bu yüzden link açıldıktan sonra her oyuncu, oyunu açan bilgisayara doğrudan bağlanmayı da dener (WebRTC). Olursa oyun oradan akar, olmazsa ya da koparsa linkten sürer.

- Lobide adların yanında "doğrudan bağlı" ya da "tünelden bağlı" yazar.
- Tur sırasında herkesin pingi puan tablosundadır (telefonda yalnızca seninki).
- Hattı yetişmeyen oyuncuya kareler seyreltilir, ping birikmez.
- Doğrudan bağlanan oyuncu ile oyunu açan kişi birbirinin IP adresini öğrenebilir. Adresler Cloudflare ve Google'ın STUN sunucularına sorularak bulunur.
- Bazı mobil ve iş yeri hatları doğrudan bağlantıya izin vermez.

## Kontroller

SUMO:

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Atıl | Boşluk | Sağ alttaki tuş |
| Hayalet itişi (düşünce) | Arenaya tıkla | Arenaya dokun |

PvP Arena:

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Nişan ve ateş | Fare, sol tuş | Sağ altı sürükle, sona itince ateş eder |
| Şarjör | R (bitince kendiliğinden) | Bitince kendiliğinden |
| Silah değiştir | 1, 2, Q ya da tekerlek | Silah tuşu |
| El bombası, sis, flaş | 3, 4, 5 (sağ tuş eldeki ilkini atar) | Kendi tuşları |
| Atıl (çarptığını yaralar) | Boşluk | Atıl tuşu |

## Kod

- `public/modes.js`: modların listesi, kart desteleri ve para birimi. Yeni mod buraya eklenir
- `public/shared.js`: SUMO'nun kart metinleri ve arena ölçüleri
- `public/shapes.js`: arena biçimleri; düşme sınırı ve çizim aynı yerden hesaplanır
- `server/arena.js`: fizik ve kural etkileri. Yeni etki eklemek için `WHAT` içine kartı, `apply()` içine davranışını yaz
- `server/room.js`: turlar, kart dağıtımı, puan, rüşvet, bahis, gizli madde, mahkeme, ihbar, süreler (`TIMING`)
- `public/pvp.js`: PvP'nin silahları, fiyatları, kartları; hareket ve atış. Sunucu ve tarayıcı aynı kodu çalıştırır, böylece oyuncu kendi hareketini ping beklemeden görür (`public/pilot.js`)
- `public/maps.js`: PvP haritaları. Üst yarısı çizilir, alt yarısı döndürülerek üretilir
- `server/battle.js`, `server/battle-bots.js`: PvP turunun simülasyonu, görüş, yasa etkileri ve botlar
- `server/pvp.js`: PvP maçının akışı, alışveriş ve para
- `public/pvp-client.js`, `public/battle-render.js`, `public/battle-wire.js`: PvP ekranları, çizimi ve ağ biçimi
- `server/gazette.js`, `public/gazette.js`: maç sonu haberleri ve paylaşılan görsel
- `server/index.js`, `server/tunnel.js`: web sunucusu ve davet linki
- `server/direct.js`, `public/direct.js`: tünele uğramayan doğrudan bağlantı (`node-datachannel`, isteğe bağlı)
- `public/wire.js`, `server/pace.js`: karelerin sıkışık ağ biçimi ve oyuncunun hattına göre kare sıklığı
- `public/main.js`, `public/render.js`: ekranlar ve çizim
- `public/crowd.js`, `public/scenery.js`: SUMO'nun seyircileri ve arenaların çevresi
- `public/night.js`: PvP haritalarının zemini, duvarları, ışığı ve havası
- `public/stamps.js`: kamera yaklaşırken yavaşlatmasın diye resim olarak hazır tutulan yazılar
- `public/instruments.js`, `public/music.js`, `public/voltaj.js`: çalgılar, Mahalle ve Voltaj setlerinin besteleri; hepsi kodla üretilir, ses dosyası yoktur
- `public/soundtrack.js`: hangi sahnede hangi müziğin çalacağı, geçişler ve müzik ayarı
- `ornekler/muzik.html`: müzikleri ayrı ayrı dinleme sayfası (`python -m http.server 3140` ile açılır). Oyunun kodunu kullanır, iki seti karşılaştırır
- `ornekler/ferman.html`: strateji modu FERMAN'ın bilgisayara karşı oynanan örnek savaşı (aynı sunucuyla açılır). Oyuna bağlı değildir. İki haritası var: Ada (minyatür) ve Geçit (gece masası; dağlar geçilmez, askerlerin görmediği düşman çizilmez). Kuralları `ornekler/ferman/war.js`, düşman planları `rival.js`, haritaları `land.js`, sesleri `noise.js` içindedir. Müzikleri oyunun iki setindedir (`ferman` parçası)
- `ornekler/ferman-tarz.html`: FERMAN için üç görsel tarzı (minyatür, canlı maket, gece masası) aynı savaş üstünde gösteren karşılaştırma sayfası

Testler: `npm test`

Yazı tipleri (Barlow Condensed, Courier Prime) SIL Open Font License ile dağıtılır; lisansları `public/fonts` içinde.
