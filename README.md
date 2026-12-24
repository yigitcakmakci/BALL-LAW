# Kaybeden Kural Koyar

Tarayıcıda oynanan, 2-8 kişilik arena oyunu. Rakiplerini mühürden aşağı itersin; ilk düşen, maçın sonuna kadar geçerli bir yasa ekler. 10 turun sonunda ortada kimsenin anlamadığı bir Anayasa kalır.

## Arkadaşlarla oynamak

1. Bir kez cloudflared kur (hesap gerekmez): `winget install --id Cloudflare.cloudflared`
2. `baslat.bat` dosyasına çift tıkla. Oyun tarayıcında açılır.
3. Oda kur. Davet linki bir dakika kadar içinde hazır olur; lobide görününce arkadaşlarına at.

Siyah pencere açık kaldığı sürece oyun çalışır. Link her başlatışta değişir. Tek başına denemek için lobiden bot ekleyebilirsin.

Herkes rengini lobide seçer, bir rengi yalnızca bir kişi alabilir.

## Yasalar

Yasa, bir sarı (kim) ve bir pembe (ne olur) karttan oluşur. 12'şer kart var, yani 144 farklı yasa.

- **Gizli madde:** Bazı yasaların kimi tetiklediği karalanır, yalnızca yazan bilir. Yasanın yanındaki "Tahmin et" ile her tur bir tahmin yapılır, ilk bilen 2 puan alır.
- **Anayasa Mahkemesi:** Herkes maçta bir kez, başkasının yasasına "İtiraz et" ile dava açabilir. Oyu taraf olmayanlar verir (tarafsız insan yoksa botlar), 10 saniye sürer. Çoğunluk isterse yasa kalkar; yoksa davayı açan 2 puan kaybeder.
- **Rüşvet:** Yasa yazılırken diğerleri bir karta dokunup "olsun" ya da "olmasın" diye en çok 3 puan teklif eder. Yazan yalnızca birini kabul edebilir; puan hemen geçer, yasa anlaşmaya uymak zorunda kalır. Yazan botsa en yüksek teklifi alır.
- **Hayalet bahsi:** Düşen, turda bir kez sıradaki düşecek kişiye oynar. Bilirse 2 puan, yalnız iki kişi kaldıysa 1 puan alır. Düşüşten önceki son saniyede oynanan bahis sayılmaz, hak geri verilir.

## Arenalar

İlk tur düz arenada oynanır. Kalan turların yarısı kadarında farklı bir arena gelir, geri sayımda adı yazar:

- **Ortası delik:** Dışarıdan da ortadan da düşülür.
- **İki adalı:** Oyuncular iki adaya bölünür, aradaki köprü dardır. En az 4 kişi gerekir.
- **Dönen:** Zemin üstündekileri, bombaları ve buz izlerini sürükler, dışa doğru savurur.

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

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Atıl | Boşluk | Sağ alttaki tuş |
| Hayalet itişi (düşünce) | Arenaya tıkla | Arenaya dokun |

## Kod

- `public/shared.js`: kartların metinleri ve arena ölçüleri
- `public/shapes.js`: arena biçimleri; düşme sınırı ve çizim aynı yerden hesaplanır
- `server/arena.js`: fizik ve kural etkileri. Yeni etki eklemek için `WHAT` içine kartı, `apply()` içine davranışını yaz
- `server/room.js`: turlar, kart dağıtımı, puan, rüşvet, bahis, gizli madde, mahkeme, ihbar, süreler (`TIMING`)
- `server/gazette.js`, `public/gazette.js`: maç sonu haberleri ve paylaşılan görsel
- `server/index.js`, `server/tunnel.js`: web sunucusu ve davet linki
- `server/direct.js`, `public/direct.js`: tünele uğramayan doğrudan bağlantı (`node-datachannel`, isteğe bağlı)
- `public/wire.js`, `server/pace.js`: karelerin sıkışık ağ biçimi ve oyuncunun hattına göre kare sıklığı
- `public/main.js`, `public/render.js`: ekranlar ve çizim

Testler: `npm test`

Yazı tipleri (Barlow Condensed, Courier Prime) SIL Open Font License ile dağıtılır; lisansları `public/fonts` içinde.
