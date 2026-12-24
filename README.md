# Kaybeden Kural Koyar

Tarayıcıda oynanan, 2-8 kişilik arena oyunu. Rakiplerini mühürden aşağı itersin; ilk düşen, maçın sonuna kadar geçerli bir yasa ekler. 10 turun sonunda ortada kimsenin anlamadığı bir Anayasa kalır.

## Arkadaşlarla oynamak

1. Bir kez cloudflared kur (hesap gerekmez): `winget install --id Cloudflare.cloudflared`
2. `baslat.bat` dosyasına çift tıkla. Oyun tarayıcında açılır.
3. Oda kur. Davet linki bir dakika kadar içinde hazır olur; lobide görününce arkadaşlarına at.

Siyah pencere açık kaldığı sürece oyun çalışır. Link her başlatışta değişir. Tek başına denemek için lobiden bot ekleyebilirsin.

Herkes rengini lobide seçer, bir rengi yalnızca bir kişi alabilir.

## Yasalar

- **Gizli madde:** Bazı yasaların kimi tetiklediği karalanır, yalnızca yazan bilir. Yasanın yanındaki "Tahmin et" ile her tur bir tahmin yapılır, ilk bilen 2 puan alır.
- **Anayasa Mahkemesi:** Herkes maçta bir kez, başkasının yasasına "İtiraz et" ile dava açabilir. Oyu taraf olmayanlar verir (tarafsız insan yoksa botlar), 10 saniye sürer. Çoğunluk isterse yasa kalkar; yoksa davayı açan 2 puan kaybeder.

## Ping

Tur sırasında herkesin pingi puan tablosunda adının yanında yazar (telefonda yalnızca seninki). Hattı yetişmeyen oyuncuya kareler otomatik seyreltilir, böylece ping birikmez. Davet linki Cloudflare üzerinden dolaştığı için iyi bir hatta bile yaklaşık 100 ms görünür.

## Kontroller

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Atıl | Boşluk | Sağ alttaki tuş |
| Hayalet itişi (düşünce) | Arenaya tıkla | Arenaya dokun |

## Kod

- `public/shared.js`: kartların metinleri ve arena ölçüleri
- `server/arena.js`: fizik ve kural etkileri. Yeni etki eklemek için `WHAT` içine kartı, `apply()` içine davranışını yaz
- `server/room.js`: turlar, kart dağıtımı, puan, gizli madde, mahkeme, ihbar, süreler (`TIMING`)
- `server/index.js`, `server/tunnel.js`: web sunucusu ve davet linki
- `public/wire.js`, `server/pace.js`: karelerin sıkışık ağ biçimi ve oyuncunun hattına göre kare sıklığı
- `public/main.js`, `public/render.js`: ekranlar ve çizim

Testler: `npm test`

Yazı tipleri (Barlow Condensed, Courier Prime) SIL Open Font License ile dağıtılır; lisansları `public/fonts` içinde.
