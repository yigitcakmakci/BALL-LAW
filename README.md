# BALL-LAW

Tarayıcıda oynanan, 2-8 kişilik parti oyunu. Her turun kaybedeni, maçın sonuna kadar geçerli bir yasa ekler. Sonunda ortada kimsenin anlamadığı bir Anayasa kalır.

Lobide **Ne çıkarsa** seçili gelir: bütün oyunlar torbadadır, **Oyna**'ya basınca biri çıkar. Bir türe basınca yalnızca onun oyunları torbada kalır ("Spordan çıksın"), bir oyuna basınca illa o oynanır. Torbadakilerin hepsi oynanmadan aynı oyun yeniden çıkmaz; gazetede **Torbadan yenisini çek** ya da **Aynısını oyna** denebilir. Oyun gecesinde torba yalnızca ilk maçı seçer, sonrakiler oylanır.

Maç beklerken mahallede gezilir. Oyunlar Tab'da açılan lobide türlerine göre durur (Parti, PvP, Strateji, Yarış, Spor), oda sahibi seçer:

- **SUMO:** Rakiplerini mühürden aşağı it. İlk düşen yasa yazar, maç 10 tur sürer.
- **KALABALIK:** Pazar yerinde herkes birbirine benzer. Dört gizli işini mahalleli gibi davranarak bitir, sahteyi bulup göster. İlk yakalanan yasa yazar.
- **TEK KEPENK:** Hep birlikte gece büfesi işletirsiniz. Kasa ortak, bahşiş tabağı götürenin. Tost yanar, tüp biter, omuz atılır.
- **KİRLİ ÇAMAŞIR:** Herkes aynı resme birer çizgi ekler, biriniz ne çizildiğini bilmez. Yalancıyı oylayıp bulun.
- **SON KAT:** Su basan apartmanda yukarı kaçılır. Kafaya basıp sekilir, ayaktan çekilir. En son kuru kalan kazanır.
- **YAKARTOP:** İki sokak takımı, üç top. Vurulan kenara geçer, oradan birini vurursa sahaya döner.
- **MİNYATÜR GOLF:** Herkes aynı anda vurur, toplar çarpışır. Sonuncu, sahaya maç boyunca kalan bir engel koyar.
- **KAÇAK KAT:** Aynı binaya sırayla kat çıkarsınız. Malzemeden çalan çok kazanır, bina kimin sırasında yıkılırsa yasayı o yazar.
- **PvP Arena:** İki takım, silahlar ve para. 6 tur alan takım kazanır.
- **EMANET:** PvP'nin tik tak eden çantalı hâli. Çanta kimin yarısında patlarsa o takım turu kaybeder. 4 tur alan kazanır.
- **HASIMLAR:** PvP'nin takımsız hâli. Herkesin gizli bir hedefi var, sen de birinin hedefisin. 5 turun puanı toplanır.
- **FERMAN:** Strateji. Özel birlik için gizli teklif verilir, herkes bir ordu kurar, yolunu çizer, savaşta emrini ulakla yollar. 4 savaş alan takım kazanır.
- **HİSAR NÖBETİ:** Strateji. Hepiniz aynı kaledesiniz, herkesin bir kapısı var. Karanlıkta gelen orduya karşı gün doğana kadar altı nöbet dayanırsanız birlikte kazanırsınız.
- **DİVAN:** Strateji. Herkes ayrı bir paşa. Mektuplarla söz verilir, emirler kapalı zarfla aynı anda açılır, sözünü tutup tutmamak sana kalmış. 5 mevsimin sonunda en zengin kazanır.
- **SON DURAK:** Gece dolmuş yarışı. Yolcunu kap, son durağa ilk var. 5 seferin sonunda kasası en dolu olan kazanır.
- **YOL ÇALIŞMASI:** Gündüz şantiyesinde kepçe yarışı. Kovayı molozla doldur, rakibine savur. Sonuncu, yola maç bitene kadar kalan bir parça koyar.
- **ÇEVİRME:** Gece semtte kovalamaca. Her gece biriniz zabıta, ötekiler dolmuşta. Ayakta yolcu iyi para, yakalanınca iyi ceza. Herkes bir gece zabıta olunca kasası en dolu olan kazanır.
- **GECE DERBİSİ:** İki takım, bir top, bir hakem. Yasalar yalnızca hakem görürse işler. İlk 5 golü atan kazanır.

## Arkadaşlarla oynamak

1. Oyunu indir: GitHub'da **Code > Download ZIP**, sonra zip'e sağ tıklayıp **Tümünü ayıkla**.
2. Klasördeki `baslat.bat` dosyasına çift tıkla. İlk açılışta gerekenleri kendisi indirir (Node.js ve davet linkini açan cloudflared, toplam 100 MB kadar), sonra oyun tarayıcında açılır. Windows "bilgisayarınızı korudu" derse **Ek bilgi > Yine de çalıştır**.
3. Modu seçip oda kur. Davet linki birkaç saniyede gelir ama dışarıdan açılması bir iki dakika sürebilir, açıldığında lobideki uyarı kalkar; sol üstteki "Davet et" ile kopyalayıp arkadaşlarına at. Linki açan, kimin hangi oyuna çağırdığını görür.

İndirilenler oyunun `arac/` klasöründe durur, bilgisayara bir şey kurulmaz ve yönetici izni istenmez; oyunu silince onlar da gider. Node.js ya da cloudflared zaten kuruluysa onlar kullanılır. Mac ve Linux'ta: Node.js 20 ya da yenisi, `npm install`, `npm run davet`.

Siyah pencere açık kaldığı sürece oyun çalışır. Link her başlatışta değişir. Tek başına denemek için lobiden bot ekleyebilirsin.

Herkes rengini lobide kendi topuna tıklayıp ya da boyacının kazanına girip seçer, bir rengi yalnızca bir kişi alabilir.

## Hesap

Giriş ekranında **Misafir**, **Giriş yap** ve **Hesap aç** vardır. Misafir yalnızca adını yazar. Hesap için ad ve şifre yeter, e-posta istenmez.

- **Saklananlar:** renk, ses ve kontrol ayarları, talih salonundaki fişler ve sicil (maç, galibiyet, yazılan yasa, birinci bitirilen oyun gecesi). Bozulan maçlar ve tek insanın botlarla oynadıkları sicile yazılmaz.
- **Ad:** Hesabı olan bir adı başkası kullanamaz. Büyük küçük harf, Türkçe harf ve boşluk farkı yeni ad sayılmaz.
- **Sicil:** Lobideki **Sicil** düğmesi odadaki hesapları yan yana gösterir. Misafir de buradan, odadan çıkmadan hesap açabilir; elindeki fişler hesabına geçer. Şifre de buradan değişir.
- **Unvanlar:** Maçta ya da handa başına gelenlerden kazanılır, hesaba bir kez yazılır, güç vermez. Kazanınca maç sonunun gazetesinde duyurulur. Sicil'den takılan unvan mahallede adın altında durur; kazanılmayanlar orada yazmaz. Misafir ve botlarla tek başına oynayan kazanamaz.
- **Oturum:** Davet linki değişince tarayıcı kimseyi tanıyamaz, o yüzden yeni linkte bir kez giriş yapılır. Aynı adreste kaldıkça giriş açık durur.
- **Maç kaydı:** Her maçın modu, süresi, kaç kişi oynandığı, kazananın sırası, yazılan yasa kartları ve çıkanlar `veri/maclar.jsonl` dosyasına yazılır. Ad, elle yazılan yasa ve oda kodu yazılmaz, dosya hiçbir yere gönderilmez. `npm run kayit` mod mod özetini gösterir; denge ayarı buna bakılarak yapılır.
- **Dosya:** Hesaplar oyunu açan bilgisayarda, `veri/hesaplar.json` içinde durur; şifrelerin kendisi değil özeti yazılır. Klasör git'e girmez, yedeklemek için kopyalaman yeter. Başka bir klasör için `VERI` ortam değişkeni verilir.

## İlk maç

Bir modu ilk kez oynayan, gereken anda tek cümlelik ipuçları görür: ihale açılınca ihaleyi, top ayağına gelince pası ve şutu, şarjör azalınca doldurmayı. Her ipucu bir kez çıkar; oyuncu o şeyi zaten yaptıysa hiç çıkmaz. Görülenler ayarlarla birlikte hesapta (misafirde tarayıcıda) durur. Ayarlar panosundaki **İpuçları** düğmesi kapatır; kapatıp açınca baştan başlar. FERMAN'ın ilk planında ordu hazır kurulu gelir, istenirse değiştirilir.

## Mahalle

Oda kurulunca herkes havuzun başında belirir. Hareket ve atılma SUMO'dakiyle aynıdır, **E** yakındaki şeyi kullanır, **Tab** lobiyi açar. Kamera dışarıda uzaktan bakar, bir binaya ya da mahzene girince yaklaşır.

- **Dolmuş:** Oda sahibi **Oyna**'ya basınca gelir, en çok 10 saniye bekler. **E**'ye (telefonda **Kullan**'a) basan olduğu yerden biner, bütün insanlar binince botlar beklenmeden kalkar. Binmeyeni kapısından içeri çeker. Yola çıktıktan sonra mod ve takımlar değişmez. Gazeteden "Tekrar oyna" denirse dolmuş beklenmez.
- **Kırık Mühür Hanı:** İki müzisyen takımı altı parça çalar. İstek kutusundan şarkı seçilir, duvardaki çalgılar 1-8 tuşlarıyla çalınır, pistte halay kurulur, masada bilek güreşi yapılır.
- **Talih Salonu:** Hanın alt katı. Handaki kırmızı halılı merdivenden inilir, kendi müziği çalar. Masaya ya da makineye yanaşıp **E**'ye basınca, 21 ve pokerde tabureye oturunca oyunun ayrıntılı ekranı açılır; tuşlar ekranın altında yazar. Fişler yalnızca burada geçer, bitince merdivenin solundaki kasa veresiye verir. Hesabı olanın fişi bir dahaki oyuna kalır.
  - **Rulet** ve iki **21** masası.
  - **Poker:** Altı kişilik Texas Hold'em, pot ortak. Masada arkadaş azsa salonun gediklileri oturur; onlar da yalnızca kendi kartlarını bilir.
  - **Barbut:** Biri zarları atar, herkes atanın kazanacağına ya da kaybedeceğine fiş koyar. İki yanın şansı eşittir.
  - **Salyangoz yarışı:** Altı salyangozun formu her yarışta değişir, şansı az olanın katı yüksektir.
  - **Uçurtma:** Yükseldikçe kat artar. İp kopmadan çeken o anki katı alır.
  - **Talih makinesi:** Üç makara. Üç mühür ortak ikramiyeyi verir, ikramiye boş geçen her kolla büyür.
- **Kova Sahası:** Evrak topunu karşı kovaya sokan takımına sayı yazdırır.
- **Çınaraltı:** Çayını dökmeden 9 saniyede içen kısa süre hızlanır.
- **Kayıp mühürler:** Mahallede beş mühür saklıdır, biri mutlaka mahzendedir. Hepsi bulununca yenileri saklanır.

Gün yavaşça döner, akşam olunca lambalar yanar. Hanın müziği uzaktan boğuk, içeride açık duyulur.

## Maçı bozmak

Maç sırasında **Ayarlar**'da (ya da **Esc** ile) **Maçı boz** vardır. Oda sahibi maçı hemen bozar. Öbürleri ister; bağlı oyuncuların yarısından çoğu isterse maç yine bozulur, botlar sayılmaz. Bozulan maç sayılmaz, herkes mahalleye döner. Oyun gecesinde sıradaki mod yeniden oylanır.

## Kopanlar ve sonradan gelenler

- **Geri dönüş:** Bağlantısı kopan ya da sekmesini kapatan, linki yeniden açınca aynı yerine ve puanına döner. Tarayıcı değiştirdiyse aynı adı yazması yeter.
- **Yerine bot:** PvP, HASIMLAR, GECE DERBİSİ, HİSAR NÖBETİ, DİVAN, ÇEVİRME ve yeni parti oyunlarında kopanı dönene kadar bot oynatır; biri tamamen çıkar ve takımı eksik kalırsa yerine maç sonuna kadar bot geçer.
- **Dolu oda:** Oda botlarla doluysa gelen arkadaşa bir bot yer açar.
- **Dengesiz takımlar:** Takımlar arasında birden çok fark varsa lobi uyarır, maç ancak ikinci basışta başlar.

## Son vuruş tekrarı

SUMO ve PvP'de turu bitiren an, tur sonunda herkesin ekranında birkaç saniye yavaş çekimde bir daha oynar. Tur bir düşüşle değil süreyle bittiyse tekrar yoktur. PvP'de ardından kamera yükselir: düşenlerin tebeşir izi ve numaralı işaretleri bütün haritada görünür, altta kimin kimi neyle düşürdüğü yazar.

## Takım işareti

PvP, FERMAN ve GECE DERBİSİ'nde F tuşu ya da tekerleğe basmak, imlecin olduğu yere yalnızca kendi takımının gördüğü bir işaret koyar. İmleç görünen bir düşmanın üstündeyse işaret kırmızı olur; düşman yürürse işaret onu izlemez. Herkesin tek işareti olur, PvP'de 5, FERMAN'da 9, GECE DERBİSİ'nde 4 saniye sonra silinir. PvP'de düşen oyuncu işaret koyamaz. Botlar işaretlere bakmaz.

## Sohbet

Enter'a basınca sağ altta sohbet kutusu açılır, yine Enter gönderir, Esc kapatır. Bütün odaya gider. Maçta mesajlar 9 saniye görünüp söner, kutuyu açınca eskileri de okunur. Sonradan gelen son 40 mesajı görür. Yazarken oyun tuşları çalışmaz.

## Oyun gecesi

Tab'daki lobiden "3 maç" ya da "5 maç" seçilirse maçlar tek bir puan tablosunda toplanır.

- **Puanlar:** SUMO, KALABALIK, TEK KEPENK, KİRLİ ÇAMAŞIR, SON KAT, YAKARTOP, MİNYATÜR GOLF, KAÇAK KAT, HASIMLAR, DİVAN, SON DURAK, YOL ÇALIŞMASI ve ÇEVİRME'de ilk üç 4, 2, 1 puan alır. PvP, FERMAN ve GECE DERBİSİ'nde kazanan takımın her oyuncusu 3, her takımın en iyisi 1 puan daha alır. HİSAR NÖBETİ'nde gün doğarsa herkes 3, en çok ulufeyi alan 1 puan daha alır; kale düşerse yalnızca o 1 puan verilir. Gecenin son maçı iki kat sayılır.
- **Sıradaki oyun:** İlk modu oda sahibi seçer. Sonrakiler oylanır: herkesin bir oyu var, en çok oy alan mod oynanır, az önce oynanan mod da seçilebilir. Eşitlikte önde olanlar arasında kura çekilir. Oylama 30 saniye sürer, herkes oy verince beklemeden biter; botlar oy kullanmaz. Haritayı tablonun sonundaki oyuncu seçer, maçı yine oda sahibi başlatır.
- **Takımlar:** Takımlı maçlardan önce puana göre dengelenir, lobide değiştirilebilir.
- **Ayrılanlar:** Çıkan oyuncunun puanı durur, aynı adla dönerse geri alır. Oda sahibi geceyi erken bitirebilir.
- **Final:** Son maçtan sonra tabloda önde olan tacı takar, ötekilerin hepsine karşı 60 saniye korur. **Boşluk** ile atılıp ona çarpan bir taş söker; taşlar biterse taç en çok sökene geçer ve gecenin birincisi o olur. Tacı takan daha sık atılır, çarptığını savurur; farkı büyükse taşı da çoktur. Önde olan oyundan çıkmışsa final oynanmaz.
- Sonunda bütün maçların haberleriyle gecenin gazetesi çıkar.

## Yasalar

Yasa, bir "kim" ve bir "ne olur" kartından oluşur. Her modun kendi kartları vardır: SUMO, KALABALIK, TEK KEPENK, KİRLİ ÇAMAŞIR, SON KAT, YAKARTOP, MİNYATÜR GOLF ve KAÇAK KAT'ta 12'şer, PvP Arena'da 12 ve 13, EMANET'te ve HASIMLAR'da 13'er, FERMAN'da 14 ve 12, HİSAR NÖBETİ'nde 15 ve 11, DİVAN'da 15 ve 13, SON DURAK'ta 12'şer, ÇEVİRME'de 14 ve 13, GECE DERBİSİ'nde 12 ve 13. Aşağıdaki ödül ve cezalar SUMO ile HASIMLAR dışında puan yerine parayla ödenir (1 puan, PvP'de ve EMANET'te 500₺, FERMAN'da ve HİSAR NÖBETİ'nde 50₺, SON DURAK'ta, ÇEVİRME'de ve GECE DERBİSİ'nde 10₺, DİVAN'da 2 altın).

- **Gizli madde:** Bazı yasaların kimi tetiklediği karalanır, yalnızca yazan bilir. Yasanın yanındaki "Tahmin et" ile her tur bir tahmin yapılır, ilk bilen 2 puan alır.
- **Anayasa Mahkemesi:** Herkes maçta bir kez, başkasının yasasına "İtiraz et" ile dava açabilir. Oyu taraf olmayanlar verir (tarafsız insan yoksa botlar), 10 saniye sürer. Çoğunluk isterse yasa kalkar; yoksa davayı açan 2 puan kaybeder.
- **Rüşvet:** Yasa yazılırken diğerleri bir karta dokunup "olsun" ya da "olmasın" diye en çok 3 puan teklif eder. Yazan yalnızca birini kabul edebilir; puan hemen geçer, yasa anlaşmaya uymak zorunda kalır. Yazan botsa en yüksek teklifi alır.
- **Hayalet bahsi (SUMO):** Düşen, turda bir kez sıradaki düşecek kişiye oynar. Bilirse 2 puan, yalnız iki kişi kaldıysa 1 puan alır. Düşüşten önceki son saniyede oynanan bahis sayılmaz, hak geri verilir.

### Yasa destesi

Lobide **Kartları seç** ile oda sahibi hangi yasa kartlarının çıkabileceğini belirler; ötekiler bakabilir. Hazır desteler: **Hepsi**, **Sakin** (kimsenin turunu bozmayanlar), **Kaos** (ortalığı karıştıranlar). Karta basınca desteden çıkar ya da geri girer, her türden en az beş kart açık kalır. Her modun destesi ayrıdır, maç başlayınca kilitlenir.

### LAW'ı kapatmak

Lobide adın "LAW" parçası bir düğmedir. Oda sahibi basınca yasalar kapanır, ad "BALL" kalır; yeniden basınca açılır. Yalnızca lobide değişir, oyun gecesinde ilk maçtan sonra kilitlenir.

Kapalıyken yasa yazma, rüşvet, dava ve gizli madde yoktur, turlar art arda gelir. Hayalet bahsi kalır. SUMO 10 yerine 6 tur, SON DURAK 5 yerine 3 sefer sürer.

## PvP Arena

- **Takımlar:** İktidar ve Muhalefet. Lobide herkes takımını değiştirebilir, oda sahibi karıştırabilir. Bir turu, son ayakta kalan takım alır.
- **Alışveriş:** Her tur 25 saniyelik mağazayla başlar (ilk turda 12), herkes "Hazırım" derse beklenmez. Tabanca bedavadır. Hayatta kalan, eşyalarını sonraki tura taşır. Eleme, tur galibiyeti ve mağlubiyet para kazandırır; üst üste kaybeden daha çok alır.
- **Görüş:** Yalnızca takımının gördüğü düşman ekrana gelir. Görülmeyenin yeri tarayıcıya hiç yollanmaz, yani hileyle de açılmaz. Silah sesi yerini kabaca belli eder. Sis görüşü keser, flaş ona bakanı kör eder.
- **Mürekkep:** 50. saniyeden sonra harita kenarlardan daralır, dışarıda kalan can kaybeder.
- **Yasa:** Turu kaybeden takımdan ilk düşen yazar, iki takımı da bağlar. Örnek: "Şarjör değiştiren bomba bırakır".
- **Haritalar:** Altı tane: Adliye, Arşiv, Meydan, Metro (uzun koridorlar, uzaktan nişan), Matbaa (dar odalar, yakın dövüş), Liman (ortası açık, konteynerlerin arkasından dolanılır). Kutuların üstündeki harf ve numara yer tarif etmek içindir ("B3'ün arkasında").
- 5-5 olursa son tur karar turudur, yasaların etkisi iki katına çıkar.

## EMANET

PvP Arena'nın haritaları ve silahlarıyla oynanır, silahların gücü aynıdır.

- **Çanta:** Orta çizgide başlar, dokunan alır. İlk 25 saniye patlamaz, sonra 70. saniyeye kadar her an patlayabilir. Kimin yarısındaysa o takım turu kaybeder; 4 tur alan kazanır.
- **Taşıyan:** Yavaşlar, yalnızca tabanca kullanır ve yerini herkes görür. Çantayı sağ tıkla atar; aldıktan sonra 0,8 saniye beklemesi gerekir. Ona atılıp çarpan çantayı düşürtür.
- **Düşen** 5 saniye sonra döner. Turu yalnızca çanta bitirir, mürekkep yoktur.
- **Silah:** Her tur bedava seçilir. Tabanca, zırh, el bombası, sis ve flaş herkeste vardır.
- **Yasa:** Kaybeden takımdan çantaya son dokunan yazar. PvP'nin kartlarına "Çantayı alan" ve "Çantayı atan" eklenir. Para yalnızca rüşvet, tahmin ve dava içindir.
- Çantaya kimse dokunmadan patlarsa tur sayılmaz.

## HASIMLAR

PvP Arena'nın haritaları ve silahlarıyla oynanır ama takım yoktur, herkes yalnızca kendi gördüğünü görür. Dörtten azsanız eksiği maç boyunca botlar tamamlar.

- **Hedef:** Geri sayımda herkese gizli bir hedef düşer. Hedefini vurmak 3, başkasını vurmak 1 puandır; hedefini vuran hemen yenisini alır. Hedefin yalnızca senin ekranında kırmızı halkalıdır.
- **Göz:** Avcın nişanını sana çevirince başının üstünde bir göz açılır. Kim olduğunu söylemez.
- **İhbar:** Hedefini görmüyorsan 12 saniyede bir, o anki yeri gösterilir.
- **Tur:** 90 saniye sürer. Düşen 3 saniyede, kimsenin görmediği bir yerde döner ve ateş edene kadar kısa süre korunur. Beş turun puanı toplanır.
- **Tur sonu:** Sırlar açılır, o tur kimlerin senin peşine düştüğü yazar.
- **Yasa:** Turun sonuncusu yazar (eşitlikte çok düşen). Yasan başkasını düşürürse 1 puan alırsın, turda en çok 3. Takım ve para kartlarının yerine "Hedefini vuran", "Ensesi karıncalanan" ve "Puanı en yüksek olan" vardır. Rüşvet, tahmin ve dava puanla ödenir.
- Sonradan gelen, tur bitene kadar öndekini izler; hiç kimsenin hedefini öğrenmez.

## FERMAN

- **Takımlar:** 1-1'den 4-4'e kadar. Takımın parası komutanlara bölünür (kişi başı değil, takım başı 1000-1500₺); sayılar eşit değilse de iki takımın parası aynıdır.
- **İhale:** Her savaştan önce tek bir özel birlik satılır: Fil, Şahi top, Mehter ya da Deliler. Takımlar 22 saniyede gizli zarfını doldurur, herkes parasının en çok yarısını koyabilir. Zarfı dolu olan takım öder ve birliği alır, en çok koyan yönetir; öbür takımın parası kalır. Eşitlikte geride olan takım, o da eşitse kura kazanır. Birlik tek savaşlıktır.
- **Plan:** Alttan asker seçilir, kendi alanına kurulur, bölükten sürükleyerek yolu çizilir. İlk planda 100, sonrakilerde 75 saniye vardır; herkes "Hazırım" derse beklenmez. Takım arkadaşının planı görünür, düşmanınki tarayıcıya hiç yollanmaz. Yolu çizilmemiş bölüğün başında "Emir?" yazar; bilerek bekletilecekse "Yerinde dursun" seçilir. Emirsiz bölük varken "Hazırım" bir kez daha sorar.
- **Savaş:** En çok 90 saniye. Bölükten yeni yol çizince emri ulak götürür, ulak vurulursa emir de kaybolur. Elde en çok 1 kişilik takımda 3, 2 ve 3 kişilikte kişi başı 2, 4 kişilikte 1 ulak durur; eksilenin yerine 15 saniyede bir yenisi gelir (eksik takıma daha sık). Üstteki **Pes et** o savaşı düşmana verir, maç sürer; takımda birkaç komutan varsa yarısından çoğu istemelidir.
- **Sarsılma:** Çok kayıp veren ya da arkadan vurulan bölük hemen kaçmaz, 3 saniye sancağı titreyerek dövüşür. O arada ulak ya da Mehter yetişirse, ya da düşman üstünden çekilirse kalır; yoksa dağılır. Kaçan bölük, kovalayan yoksa ya da ulak varınca toparlanır.
- **Ölümüne diren:** Savaşta kendi bölüğüne tıklayıp düğmeye ya da D tuşuna basınca emir bir ulakla gider. O bölük son emrini uygular ve son askerine kadar kaçmaz, ama yeni emir almaz ve gazi olmaz. Her komutan bunu bir savaşta tek bölüğe verebilir; paralı asker ve ihaleden gelen birlikler almaz.
- **Paralı asker:** Ucuz ve güçlüdür, kişi başı en çok 2 bölük. Düşmanınkine tıklayıp son verilen paranın 40₺ fazlası gönderilir; keseyi ulak götürür. Varırsa bölük o anda taraf değiştirir ve 8 saniye yeniden satılmaz, ulak vurulursa para düşmana kalır. Bunun için planda para ayırmak gerekir.
- **Zafer:** Mührü toplam 35 saniye tutan ya da düşman ordusunu dağıtan kazanır. Süre biterse mührü daha uzun tutan, eşitlikte geriye daha değerli ordu bırakan alır.
- **Gaziler:** En az yarısı sağ kalan bölük, sonraki savaşa yıldızlı ve yarı fiyatına gelir.
- **Savaş kitabı:** Her savaş bitince minyatürü çizilir: kazanan, harita, ordular ve düşen asker sayısı o savaşın kaydından gelir. Maç sonunda bu yapraklar bir kitap olur; karşı sayfalarında savaşın dökümü ve yasası durur, tamamı tek görsel olarak paylaşılır. Sayfalar okla, sağ ve sol tuşlarıyla ya da alttaki küçük resimlerle çevrilir.
- **Yasa:** Kaybeden takımda en çok kayıp veren yazar, iki orduyu da bağlar. Örnek: "Mühre basan takviye alır".
- **Haritalar:** Sekiz tane; seçilmezse karışık sırayla oynanır, bitmeden yinelenmez. Minyatür: Ada, Boğaz (geniş su, üç köprü), Bozkır (açık ova), Karakış (donmuş gölde kayılır). Gece masası: Geçit (askerlerin görmediği düşman gelmez), Hisar (dört burç), Kumullar (ortada tepe), Karaorman. Ayarlardaki "Görünüm" yalnızca kendi ekranını değiştirir, fazladan düşman göstermez.
- Ekranda herkes kendini solda görür.

## HİSAR NÖBETİ

Herkes aynı taraftadır: birlikte kazanır ya da birlikte kaybedersiniz.

- **Kale:** Oyuncu sayısı kadar kapısı vardır, her kapı bir oyuncunundur. Üç kişiden azsanız boş kapıları kalenin nöbetçileri tutar.
- **Gece:** Altı nöbet sürer, aralarda 15 saniye soluk alınır ve üç takviyeden biri seçilir (yeni bölük, taze asker, demir kapı, büyük kazan, mangal). Herkes seçince beklenmez.
- **Karanlık:** Düşman ışığa girene kadar yalnızca meşalesiyle görünür. Bazı meşalelerin altında kimse yoktur.
- **Sancak:** Düşman ortadaki sancağın çevresinde sizden kalabalık kalırsa sancak iner; dibe inerse kale düşer.
- **Bölükler:** Sürükleyip yollanır, emirler ulaksız gider. Okçu sura çıkar ama kendi surunun dibini vuramaz; orayı zift temizler, komşunun okçusu yandan vurur.
- **Kapı:** Açılıp kapanır, kırılırsa yanındaki sur da çöker ve gedik nöbet bitene kadar açık kalır. Zift kapının önünü yakar, kendi askerini de. Çan yardım çağırır.
- **Yasa:** Kapısı ilk düşen yazar; hiçbiri düşmediyse en çok hasar alan kapının sahibi. Yasa düşmanı da sizi de bağlar, aynı düşman bölüğüne nöbette bir kez işler. Son nöbette etkiler iki kattır.
- **Ulufe:** Düşen her asker 4₺, başkasının kapısındaysa 8₺, ziftle yakalanan 3₺; kapısı ayakta kalan 60₺ alır.
- **Gece seçimi:** Lobide Sakin, Uzun ya da Kanlı gece seçilir; düşmanın kalabalığı değişir.

## DİVAN

Herkes ayrı bir paşadır, takım yoktur. Dört kişiden azsanız eksik koltuklara bot oturur.

- **Mevsim:** Maç beş mevsimdir, her mevsimde iki kez divan toplanır. Divanda 40 saniye düşünülür (ilkinde 60), herkes zarfını mühürleyince beklenmez.
- **Emir:** Divan başına üç hak vardır. Kendi toprağından komşusuna ok çekilir; asker yarısıyla ya da hepsiyle yürür, başkasının toprağına yardıma da gidebilir. Bütün zarflar aynı anda açılır.
- **Savaş:** Kalabalık olan alır. Aynı toprağa birlikte saldıranların askeri toplanır, toprağı en çok yollayan tutar; eşitlerse kimse alamaz. Karşı karşıya yürüyenler yolda çarpışır.
- **Kale:** Alınmaz ama yağmalanır, hazineden en çok 3 altın gider. Suru 3 asker sayılır.
- **Mektup:** Divan başına üç mektup yazılır: söz ver, söz iste, birlikte alınacak toprağı göster ya da kendi cümleni yaz. Kimin kime yazdığını herkes görür, içini yalnızca ikisi bilir.
- **Söz:** "Bu divanda toprağına yürümem" demektir. Tutulursa ikisine de 1 altın gelir. Söz verdiğine saldıran, askerin yarısını gafil avlar ama bunu bütün masa öğrenir.
- **Altın:** Her divanın sonunda toprak başına 1, Payitaht için 3 altın gelir. Puan da para da budur; rüşvet hazineden ödenir.
- **Yasa:** Mevsimde en az kazanan yazar, herkesi bağlar. Örnek: "Sözünden dönen bir toprağını isyana kaptırır". Son mevsimde etkiler iki kattır.
- **Haritalar:** Ova (her toprak komşusuna açık), Göl (kıyıdakiler birbirine kayıkla geçer), Sıradağ (iç topraklar yalnızca Payitaht üzerinden buluşur). Seçilmezse kura çekilir.

## SON DURAK

- **Sefer:** Garajdan iskeleye, iki dakika kadar süren tek yol. Herkes kendi ekranında kendi dolmuşunu görür, kimse elenmez. Birinci varınca kalanların 25 saniyesi olur.
- **Para:** Varış sırasına göre 100, 75, 55, 40, 28, 18, 9₺. İstediği durakta inen yolcu 15₺, son durakta inen 10₺ bırakır; durağı kaçırılan yalnızca 3₺ verir.
- **Yolcu:** Durakta yavaşlayınca biner ve iner, en çok altı kişi sığar. Rakibine sert çarparsan bir yolcusu senin dolmuşuna atlayabilir.
- **Yol:** Taksi, kamyonet ve otobüsler iki yönde akar, kavşaklarda ışık, bir yerde tren geçidi vardır. Noktalı ara sokaklar kestirmedir. Öndeki aracın arkasına takılmak ve trafikten sıyrılmak gazı doldurur, boşluk onu harcar.
- **Yasa:** Son durağa en son varan yazar, herkesi bağlar. Örnek: "Kornaya basan havaya fırlar". Son seferde yasaların etkisi iki katına çıkar.
- **Kalkış:** İlk seferde sıra kurayladır, sonrakilerde kasası dolu olan en arkadan kalkar.

## YOL ÇALIŞMASI

- **Yarış:** Kavşak Şantiyesi'nde sekiz biçimli bir pist, üç tur, beş yarış. İlk yarışta ızgara kurayla, sonrakilerde geçen yarışın sonuncusu önde kalkar. Birinci varınca kalanların 20 saniyesi olur.
- **Kova:** Molozun içinden geçince dolar. Doluyken **Boşluk** molozu savurur, isabet eden yavaşlar. Boşken öndeki rakibi havaya kaldırıp geri bırakır.
- **Para:** Varış sırasına göre 100, 75, 55, 40, 28, 18, 9₺. Beş yarışın sonunda kasası en dolu olan kazanır.
- **Parça:** Bu modda yasa yazılmaz. Her yarışın sonuncusu, önüne gelen üç parçadan birini paftada istediği yere koyar; parça maç bitene kadar orada kalır, koyanı da yakalar. Yolu kapatan ya da başka parçaya binen yer seçilemez.
- **Maç sonu:** Gazetenin altında yolun ilk projesi ile son hâli yan yana durur, her parçanın kaç kişiyi yakaladığı yazar.
- Tuşlar ve bakış SON DURAK ile ortaktır, Ayarlar'dan değişir.

## ÇEVİRME

- **Gece:** 80 saniye, açık bir semt: sekiz durak, meydan, ara sokaklar, sahil. Her gece bir kişi zabıtadır, herkes bir gece zabıta olunca maç biter (en az dört gece).
- **Yolcu:** Durağın yanında yavaşlayınca biner, gideceği durakta inip 10₺ bırakır. Altı kişi oturur, dördü daha ayakta binebilir; ayakta yolcu yasaktır.
- **Ceza:** Zabıta, ayakta yolcusu olan dolmuşun dibinde kalırsa çevresindeki halka dolar ve cezayı keser: 30₺, ayaktaki her kişi için 15₺ daha. Ceza zabıtanın kasasına girer.
- **Çökün!** Dolmuşta **Boşluk** ayaktakileri üç saniye saklar. Zabıta o sırada dibindeyse eli boş kalır; sonra yedi saniye dinlenirler.
- **Çevirme:** Zabıtada **Boşluk** sokağa çevirme kurar; ayakta yolcuyla geçen durdurulur.
- **İhbar:** Bir dolmuş ayakta yolcu almaya başlayınca o durağın adı zabıtaya bildirilir.
- **Yasa:** Gecenin en az kazananı yazar, zabıta dâhil herkesi bağlar. Örnek: "Zabıtaya yakalanan havaya fırlar". Son gece yasaların etkisi daha uzundur.
- Tuşlar SON DURAK ile ortaktır, Ayarlar'dan değişir. Kamera hep kuzeye bakar.

## KALABALIK

- **Pazar yeri:** 34 mahalleli ve siz, hepiniz aynı kasketi takarsınız. Kendini ayağının altındaki okla tanırsın; kimin oyuncu olduğu ekrana değil, tarayıcıya bile gönderilmez.
- **İş:** Kartında yazan yere git, **Boşluk** ile iki saniyede bitir. Biten işin yeri herkese duyulur ("Pırrr!"), kimin yaptığı duyulmaz. Dört işi ilk bitiren turu bitirir.
- **Göster:** Kuşkulandığına tıkla. Oyuncuysa yakalanır ve kalan sürede kedi olarak dolaşır. Mahalleliyse birkaç saniye senin kim olduğun belli olur.
- **Koşmak:** **Shift** ile koşulur ama mahalleli koşmaz.
- **Puan:** Biten iş 1, bulunan oyuncu 2, dördüncü iş 2, yakalanmamak 1. Altı tur, yasasız dört tur.
- **Yasa:** İlk yakalanan yazar, herkesi bağlar. Örnek: "Tek başına kalan avazı çıktığı kadar bağırır".
- Dörtten az kişide eksiği maç boyunca bot tamamlar.

## TEK KEPENK

- **Tost:** Makineye ekmek, içine kaşar, sucuk ya da ikisi; elin boşken **Boşluk** ile bas. 6 saniyede pişer, 7 saniye daha beklerse yanar. Ne yapabileceğin hep altta yazar.
- **Bahşiş:** Siparişi müşterinin önüne koyan alır, tostu kimin yaptığı sorulmaz. Müşteri az beklediyse 3, çok beklediyse 1.
- **Omuz:** **Shift** ile yanındakini savurursun, elindeki yere düşer; yerdeki herkesindir.
- **Tüp:** Bitince ne tost pişer ne çay demlenir. Yenisini takan 2 bahşiş alır.
- **Kasa:** Ortaktır. 80 saniyede hedef kadar servis çıkarsa herkese 2 bahşiş daha, çıkmazsa herkesin bahşişi yarıya iner.
- **Yasa:** Vardiyada en az bahşiş alan yazar. Örnek: "Omuz atan elindekini fırlatır". Beş vardiya, yasasız dört.

## KİRLİ ÇAMAŞIR

- **Kelime:** Herkes aynı kelimeyi görür, yalancı yalnızca konusunu bilir. Altı konuda 36 kelime var; kelime yalancının tarayıcısına hiç gönderilmez.
- **Çizgi:** Sıran gelince 9 saniyede tek çizgi. Kalemi kaldırınca sıra geçer. Yediden az kişide herkes ikişer kez çizer.
- **Oylama:** 22 saniye tartışılır (**Enter** sohbeti açar), yalancı sandığının topuna basılır. En çok oyu tek başına alan yakalanır.
- **Son şans:** Yakalanan yalancı altı kelimeden doğrusunu seçerse yırtar.
- **Puan:** Yakalanmayan yalancı 3, kelimeyi bilen yalancı 2. Yalancıya oy veren 1, yalancı düşünce masumların hepsi 1 puan daha.
- **Yasa:** Yakalanan yalancı yazar, kaçtıysa boş yere en çok oy alan. Yasalar ele işler. Örnek: "Kenara değen aynadan çizer". Beş tur, yasasız dört.

## SON KAT

- **Tırmanış:** 17 kat, her turda başka dizilir. Pervazlardan alttan geçilir, üstüne basılır; **S** ile alt kata inilir. Sarı çamaşır ipi iki kat fırlatır.
- **İtişme:** Kafasına bastığın aşağı iner, sen sekersin. **Shift** hemen üstündekini ayağından çeker, seni yukarı atar.
- **Su:** Her saniye biraz daha hızlı yükselir, geride kalınca arayı kapatır. Islanan simidiyle yüzer ve üstündeki kurulara su sıkar.
- **Puan:** Senden önce ıslanan her oyuncu 1, çatıya ilk çıkana 2.
- **Yasa:** İlk ıslanan yazar. Örnek: "Kafasına basılan yukarı fırlar". Beş tur, yasasız dört.

## YAKARTOP

- **Atış:** Yerdeki topun üstünden geçince alırsın. **Sol tuş** basılıyken atış sertleşir, bırakınca fareye doğru gider. Top elde en çok 6 saniye durur.
- **Tutuş:** Top gelirken **Shift** onu havada tutar: atan bir can kaybeder, kenardaki bir arkadaşın döner.
- **Can:** Kafadaki şapkalardır. İkişer can, iki kişilik takımda üçer. Canı biten rakip sahanın arkasına geçer, oradan birini vurursa tek canla döner.
- **Tur:** Sahada oyuncusu kalmayan kaybeder. 45. saniyeden sonra sahaya yeni toplar iner. Üç tur alan maçı kazanır, yasasız maçta iki.
- **Puan:** Vuruş 2, tutuş 3, turu alan takımın her oyuncusuna 2.
- **Yasa:** Kaybeden takımda ilk vurulan yazar. Eksik oyuncuyu bot tamamlar, takımlar hep denktir.

## MİNYATÜR GOLF

- **Vuruş:** Sapan gibi: bas, geriye çek, bırak. Herkes hazır olunca ya da 11 saniye dolunca bütün toplar aynı anda gider.
- **Çukur:** Sekiz saha var, bir çukurda en çok 6 vuruş. Çok hızlı geçen top dudaktan döner. Son kişi kalınca çukur kapanır.
- **Puan:** İlk vuruşta giren 6, sonra 4, 3, 2, 1. Suya düşen bir vuruş ceza alır.
- **Engel:** Sonuncu, sıradaki çukura üç engelden birini koyar: kum, su, tampon, değirmen, vantilatör, mıknatıs. Koyulan engel maç bitene kadar aynı yerde kalır; çukura, başlangıca ya da duvara denk geldiği sahada görünmez.
- **Yasa:** Sonuncu yazar, çoğu sıradaki vuruşu bozar. Örnek: "Başka topa çarpanın topu gülle olur". Altı çukur, yasasız beş.

## KAÇAK KAT

- **Sıra:** Herkes aynı binaya sırayla kat çıkar. Vinç katı sallar, tıklayınca ya da dokununca kat iner; 9 saniyede bırakmazsan kendi iner.
- **Malzeme:** Tam çimento 1, az çimento 2, deniz kumu 3 puan. Seçimini yalnızca sen görürsün. Çürük kat, üstüne yük bindikçe dayanamaz olur. Tam oturtana 1 puan daha.
- **Denge:** Her katın üstündeki ağırlık hesaplanır; ağırlık alttaki katın dışına kayarsa bina oradan kırılır. Üstteki çubuk en çok zorlanan katı gösterir.
- **Zabıta ve payanda:** Her binada birer hak. Zabıta son katı denetler: çalınan pay çağırana geçer, boş ihbar 1 puandır. Payanda, kat çıkmak yerine binayı doğrultur.
- **Yıkım:** Bina kimin sırasında yıkılırsa o binadan puan alamaz ve yasayı yazar. 24 kata varan bina ruhsat alır, herkes 2 puan alır.
- **Yasa:** Örnek: "Deniz kumu katanın vinci hızlanır". Yasa binayı tek başına yıkmaz. Beş bina, yasasız dört.

## GECE DERBİSİ

- **Maç:** Yokuşspor ile İskelegücü, takım başına en çok dört kişi. Kaleciler oyunundur. İlk 5 golü atan kazanır; uzun süre gol olmazsa kaleler büyür.
- **Hakem:** Sahada dolaşır, yalnızca önündeki ışığın içini görür. Görmediği yerde ne faul vardır ne yasa. Kayarak onu deviren, hakem ayağa kalkınca kırmızı kart görür.
- **Kayma:** Topu söker, geç kalırsan rakibi devirir. Hakem gördüyse sarı kart; ikinci sarı kırmızıdır, 7 saniye dışarıda beklersin.
- **VAR:** Hakemin kaçırdığını takımca bir kez geri sarabilirsin; hak her golde yenilenir.
- **Meşale:** Atak yaptıkça tribün coşar. Dolunca atılan meşalenin dumanı hakemi ve kaleciyi kör eder.
- **Yasa:** Golü yiyen takımdan topu en son kaptıran yazar, iki takımı da bağlar. Örnek: "Şut çeken hakemin gözünü bağlar". En çok beş yasa yürürlükte kalır, altıncısı en eskisini düşürür.
- **Prim:** Gol 50, asist 30, top çalma ve şut kesme 10₺. Rüşvet ve dava bu paradan ödenir.

## SUMO arenaları

İlk tur düz arenada oynanır. Kalan turların yarısı kadarında farklı bir arena gelir, geri sayımda adı yazar:

- **Ortası delik (çay bahçesi):** Dışarıdan da ortadan da düşülür.
- **İki adalı (Boğaz):** Oyuncular iki adaya bölünür, aradaki köprü dardır. En az 4 kişi gerekir.
- **Dönen (lunapark):** Zemin üstündekileri, bombaları ve buz izlerini sürükler, dışa doğru savurur.

Tribündeki her seyirci bir oyuncuyu tutar ve onun renginde atkı takar. Çarpışmalar sürdükçe heyecanlanırlar; tuttukları düşünce üzülürler. Düşeni yakalayıp tur bitene kadar elden ele taşırlar.

Maçın başında cazgır meydana iner ve herkesi bir beyitle tanıtır, sonraki turlarda yeni yasayı ilan eder. Maçtaki herkes **boşluğa** basarsa tanıtım geçilir.

## Müzik

Müzik ilk tıklamada başlar. Lobide **Ses**, maçta **Ayarlar** düğmesinden (ya da **Esc** ile) müzik ve efektler ayrı ayrı kısılır, müzik seti değiştirilir. İki set var: **Mahalle** (klarnet, darbuka, saz) ve **Voltaj** (elektro gitar, synth, elektronik davul). Seçim yalnızca kendi bilgisayarını etkiler. SUMO müziği tribün coştukça hızlanır ve her yasada bir çalgı daha katılır. PvP Arena'da çatışma başlayınca susar gibi olur, mürekkep daraldıkça gerilir. FERMAN'ın iki sette de kendi parçası vardır. SON DURAK'ta Mahalle seti dolmuşun radyosudur, Voltaj seti gece otoyolu; ikisi de hızla açılır, son düzlükte hızlanır. ÇEVİRME'de sessiz adımlarla başlar, zabıta yaklaştıkça kalabalıklaşır. GECE DERBİSİ'nde tribünün marşı çalar: top ceza sahasına yaklaştıkça açılır, golde patlar.

Menülerde farenin üstüne geldiği düğme ses verir. PvP mağazasındaki her silahın, FERMAN'daki her askerin kendi sesi vardır; çatışma sırasında panolar susar. Basınca da düğmenin işine göre ses gelir: para, damga, pusula, "olmaz". Mağaza, plan ve ihale biterken son beş saniye tıkırdar; canı azalan kendi kalbini duyar. Hepsi efektlerle birlikte kısılır.

## Resmî Gazete

Maç bitince manşet ve haberler çıkar. Bazı modların kendi yayını vardır (Son Durak Postası, Zabıta Bülteni, Gece Sporu, Şantiye Haberleri, Nöbet Defteri, Divan Havadisi): yılın rüşvetçisi, en ölümcül yasa, kan davası... Hepsi maçta tutulan sayılardan yazılır. "Görseli kopyala" ile sohbete yapıştırılır, "Görseli indir" ile PNG olarak kaydedilir.

## Ping

Davet linki Cloudflare üzerinden dolaşır ve tek başına yaklaşık 100 ms ping demektir. Bu yüzden link açıldıktan sonra her oyuncu, oyunu açan bilgisayara doğrudan bağlanmayı da dener (WebRTC). Olursa oyun oradan akar, olmazsa ya da koparsa linkten sürer.

- Lobide adların altında "doğrudan" ya da "tünelden" yazar.
- Tur sırasında herkesin pingi puan tablosundadır (telefonda yalnızca seninki).
- Hattı yetişmeyen oyuncuya kareler seyreltilir, ping birikmez.
- Doğrudan bağlanan oyuncu ile oyunu açan kişi birbirinin IP adresini öğrenebilir. Adresler Cloudflare ve Google'ın STUN sunucularına sorularak bulunur.
- Bazı mobil ve iş yeri hatları doğrudan bağlantıya izin vermez.

## Kontroller

Mahalle:

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Atıl | Boşluk | Atıl tuşu |
| Kullan | E | Kullan tuşu |
| Lobi | Tab | Sağ üstteki düğme |

SUMO:

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Atıl | Boşluk | Sağ alttaki tuş |
| Aşır (biri sana yapışmışken) | Ondan uzağa basarken Boşluk | Ondan uzağa sürüklerken sağ alttaki tuş |
| Hayalet itişi (düşünce) | Arenaya tıkla | Arenaya dokun |

PvP Arena:

| | Bilgisayar | Telefon |
|---|---|---|
| Hareket | WASD / ok tuşları | Sol altı sürükle |
| Nişan ve ateş | Fare, sol tuş | Sağ altı sürükle, sona itince ateş eder |
| Şarjör | R (bitince kendiliğinden) | Bitince kendiliğinden |
| Silah değiştir | 1, 2, Q ya da tekerlek | Silah tuşu |
| El bombası, sis, flaş | 3, 4, 5 (sağ tuş eldeki ilkini atar) | Kendi tuşları |
| Çantayı at (EMANET) | Sağ tuş | At tuşu |
| Takım işareti | F ya da tekerleğe basmak | Yok |
| Sohbet | Enter | Sohbet düğmesi, dövüş dışında |
| Atıl (çarptığını yaralar) | Boşluk | Atıl tuşu |

FERMAN fareyle oynanır: karta tıkla, alana tıklayıp kur, bölükten sürükleyip yol çiz. Takım işareti burada da F ya da tekerlektir. Bilgisayar ekranı için yapıldı.

HİSAR NÖBETİ de fareyle oynanır: bölüğü tutup gideceği yere sürükle ya da tıkla ve yeri göster. **1**-**5** bölük, **A** hepsi, **E** kapı, **Boşluk** zift, **F** yardım, **Esc** seçimi bırakır.

DİVAN'da toprağından komşusuna sürükle ya da ikisine sırayla tıkla; okun üstündeki sayı yarısı ile hepsi arasında geçer. Paşaya tıklayınca mektup yazılır. **Boşluk** zarfı mühürler ya da açar, **Geri** tuşu son emri siler, **Esc** seçimi bırakır.

SON DURAK:

| | Bilgisayar | Telefon |
|---|---|---|
| Gaz | W / yukarı ok | Kendiliğinden |
| Fren, durunca geri | S / aşağı ok | Sol altı aşağı sürükle |
| Direksiyon | A, D / sol ve sağ ok | Sol altı yana sürükle |
| Gaza aban | Boşluk | Sağ alttaki tuş |
| Korna | E | Yok |
| Yola dön (takılınca) | R | Yok |

Herkes yarışın tuşlarını ve bakışını kendisi seçer; lobideki yarış panosunda, maçta da Ayarlar düğmesinde durur:

- **Tuşlar:** Direksiyon (yukarıdaki tablo) ya da Yön tuşları. Yön tuşlarında bastığın yöne gidersin: D ileri, W ve S yukarı aşağı, A fren ve geri.
- **Bakış:** Yandan (yol soldan sağa akar) ya da Arkadan (yol aşağıdan yukarı akar). Arkadan bakarken yön tuşlarında ileri W, sol A, sağ D'dir.

KALABALIK'ta WASD yürütür, **Boşluk** işi yapar, tıklama gösterir, **Shift** koşturur. Telefonda sol çubuk, **Yap** ve **Koş** düğmeleri vardır. TEK KEPENK'te **Boşluk** her işi yapar, **Shift** omuz atar. SON KAT'ta **Boşluk** zıplatır, **Shift** ayaktan çeker. YAKARTOP'ta **sol tuş** atar, **Shift** tutar. KİRLİ ÇAMAŞIR ve MİNYATÜR GOLF yalnızca fareyle ya da parmakla oynanır. KAÇAK KAT'ta **Boşluk** da katı bırakır.

ÇEVİRME'de tuşlar aynıdır; **Boşluk** dolmuşta ayaktakileri çöktürür, zabıtada çevirme kurar. Bakış seçeneği yoktur.

GECE DERBİSİ:

| | Bilgisayar | Telefon |
|---|---|---|
| Koş | W A S D / oklar | Sol altı sürükle |
| Yüzünü dön | Fare | Koştuğun yön |
| Pas (kısa), şut (basılı tut) | Sol tuş | Sahaya dokun |
| Farenin olduğu yere kay | Boşluk | Sağ alttaki tuş, koştuğun yöne |
| Meşale | E | Göstergedeki yazıya dokun |
| VAR | V | Göstergedeki yazıya dokun |
| Takım işareti | F ya da tekerleğe basmak | Yok |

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
- `public/emanet/`: EMANET'in kuralları ve kartları (`rules.js`), çanta ve yarıların çizimi (`scene.js`), üstteki şerit (`strip.js`), sesleri (`noises.js`)
- `server/emanet-battle.js`, `server/emanet-bots.js`, `server/emanet.js`: PvP turunun üstüne çanta, botların çantayla oynayışı, EMANET maçının akışı
- `public/hasim/`: HASIMLAR'ın sayıları ve kartları (`rules.js`), hedef halkası, göz ve ihbarın çizimi (`scene.js`), üstteki sıra ve hedefin dosyası (`board.js`), sesleri (`noises.js`)
- `server/hasim-battle.js`, `server/hasim-bots.js`, `server/hasimlar.js`: takımsız tur ve kimin neyi göreceği, botların avı ve şüphesi, HASIMLAR maçının akışı
- `server/free.js`: EMANET ile HASIMLAR'ın ortak yanı (bedava silah, geri dönüş)
- `public/kit.js`: PvP göstergeleri; solda can, zırh ve atılma, sağda silah, şarjör ve eşya tuşları
- `public/vault.js`: bellekte saklanan zemin ve asker resimleri; ekran kartı sıfırlanıp silinirlerse fark eder ve yeniden çizdirir
- `public/ferman/`: FERMAN'ın savaş kuralları (`war.js`), haritaları (`land.js`), kartları ve parası (`rules.js`), hazır ordular ve bot komutan (`rival.js`), çizimi (`view.js`, `look-*.js`, `scenery.js`), sesleri (`noise.js`), ağ biçimi (`frames.js`, `front.js`)
- `server/field.js`, `server/ferman.js`: FERMAN savaşına yasaların etkisi ve kimin neyi göreceği; maçın akışı, plan denetimi, para ve gaziler
- `public/hisar/`: HİSAR NÖBETİ'nin kalesi ve yolları (`keep.js`), kuralları ve nöbetleri (`siege.js`), kartları ve ulufesi (`rules.js`), bot nöbetçileri (`mates.js`), çizimi (`view.js`), sesleri (`noises.js`), ağ biçimi (`frames.js`, `mirror.js`), görünüşü (`hisar.css`). Asker ve ses kodunun çoğu FERMAN'ındır
- `server/hisar.js`: yasaların kaleye etkisi, gecenin akışı, oyuncuların emirleri
- `public/hisar-client.js`: HİSAR NÖBETİ'nin ekranı
- `public/divan/`: DİVAN'ın haritaları (`map.js`), emirlerin ve sözlerin çözülmesi (`council.js`), yasaların karşılığı (`decrees.js`), sayıları ve kartları (`rules.js`), zarfların açılış sırası (`script.js`), bot paşalar (`viziers.js`), masanın çizimi (`view.js`, `icons.js`), zarf ve mektuplar (`desk.js`), sesleri (`noises.js`), görünüşü (`divan.css`)
- `server/divan.js`, `public/divan-client.js`: maçın akışı ve kimin neyi göreceği; ekranı ve mevsimin defteri
- `public/ferman-client.js`, `public/ferman.css`: FERMAN'ın plan ve savaş ekranı
- `server/gazette.js`, `public/gazette.js`: maç sonu haberleri ve paylaşılan görsel
- `server/index.js`, `server/tunnel.js`: web sunucusu ve davet linki
- `server/accounts.js`, `server/desk.js`: hesapların saklanması, giriş ve şifre; tarayıcıdan gelen `/hesap/` istekleri
- `public/tips.js`: ilk kez oynayana ipuçları, ne zaman çıktıkları ve kartın kendisi
- `public/account.js`, `public/prefs.js`: giriş alanı ve sicil panosu; tarayıcıda ve hesapta saklanan ayarların listesi
- `public/titles.js`, `server/titles.js`: unvanların adları ve kaç kez gerektiği; maçtan sayılıp hesaba yazılmaları
- `server/direct.js`, `public/direct.js`: tünele uğramayan doğrudan bağlantı (`node-datachannel`, isteğe bağlı)
- `public/wire.js`, `server/pace.js`: karelerin sıkışık ağ biçimi ve oyuncunun hattına göre kare sıklığı
- `public/main.js`, `public/render.js`: ekranlar ve çizim
- `public/lobby.js`, `public/curtain.js`: giriş ve lobi; ekranlar arası geçişler, perde ve damga
- `server/hall.js`: mahallenin kuralları; dolmuş, halay, bilek güreşi, evrak topu, mühürler, kediler ve botlar
- `server/casino.js`: talih salonunun kuralları; çark, 21 masaları, fişler ve oynayan botlar. Poker `server/poker.js`, ayakta oynananlar `server/salon.js` içinde
- `public/town-client.js`, `public/town.css`: mahallenin ekranı, tuşları ve sesleri
- `public/town/`: mahallenin planı ve gizli geçitleri (`plan.js`), sunucuyla ortak kuralları (`rules.js`), ağ biçimi (`frames.js`, `mirror.js`), çizimi (`view.js`, `art.js`, `tools.js`, `prints.js`), hanın ve salonun sesi ve parçaları (`band.js`, `pieces.js`, `salon-music.js`), talih salonunun ortak kuralları (`luck.js`, `games.js`), çizimi (`salon.js`, `felt.js`, `screens.js`), masa ekranı ve sesleri (`table.js`, `clinks.js`)
- `public/screens.css`: bütün panoların ortak iskeleti
- `public/kilik.css`: her modun kendi menü kılığı: SUMO çadırı, dolmuşun önü, yol denetimi, saha, pafta, sur, halı. PvP ve FERMAN'ınkilerin çoğu `noir/` ve `sefer/` içindedir
- `server/parca.js`: davet programını indirir ve özetini doğrular. Sürüm yükseltince özetleri de değiştir; Node'un sürümü ve özeti `baslat.bat` içindedir
- `public/dik.css`: dik telefon. Göstergeler skorların altı (`--tavan`) ile yasaların üstü (`--taban`) arasına dizilir; iki kenarı `main.js` ölçer. Yeni moda sabit yükseklikte gösterge koyma, bu ikisini kullan
- `public/art/kursu.js`: maç sonu kürsüsünde dolmuş, kepçe ve formalı oyuncular
- `public/art/`: kart, mod, silah ve oyuncu resimleri; hepsi kodla çizilir. Yeni kart eklenince `cards.js` içine sahnesi de yazılır (`test/art.test.js` eksik olanı söyler)
- `public/crowd.js`, `public/scenery.js`: SUMO'nun seyircileri ve arenaların çevresi
- `public/panayir/`: SUMO'nun havası. `mani.js` cazgırın beyitleri (yenisi buraya eklenir), `cazgir.js` tanıtım ve yasa ilanı, `ride.js` bayraklı panayır yolu, `carry.js` düşenin tribünde elden ele taşınması, `figures.js` çizimler, `air.js` ve `noises.js` sesleri
- `public/noir/`: PvP'nin havası. `ride.js` tünelden geçen dolmuş, `outside.js` haritaların çevresi, `scene.js` olay yeri, `desk.js` ve `report.js` yasanın yazıldığı masa, `dossier.js` maç sonu dosyası, `impact.js` ateşin ve isabetin hissi (namlu alevi, kovan, kıvılcım, isabet işareti, kısa titreme), `shots.js` silah ve isabet sesleri, `ambience.js` ve `noises.js` sesleri
- `public/sefer/`: FERMAN'ın havası. `ride.js` camı minyatüre dönüşen dolmuş, `leaf.js` ve `folio.js` savaşın çizilen yaprağı, `tent.js` ve `edict.js` yasanın yazıldığı otağ ve ferman, `crier.js` tellal, `book.js` ve `plates.js` maç sonu kitabı, `figures.js` ortak çizimler, `air.js` ve `noises.js` sesleri
- `public/durak/`: SON DURAK. Yarışın kuralları (`race.js`, `bus.js`, `rules.js`), yolu (`road.js`, `city.js`), bot şoför (`driver.js`), ağ biçimi ve tarayıcıdaki tahmini (`frames.js`, `mirror.js`), çizimi (`flat.js`, `flat-art.js`, `atlas.js`, `moments.js`), göstergesi (`hud.js`, `durak.css`), garajdan çıkış (`ride.js`), sesi ve radyosu (`noise.js`, `radyo.js`)
- `public/steer.js`: üç yarışın ortak direksiyonu; tuş düzeni, bakış yönü ve ayarları
- `public/yol/`: YOL ÇALIŞMASI. Yarışın kuralları (`race.js`, `digger.js`, `bucket.js`), yola konan parçalar (`works.js`), bot operatör (`pilot.js`), ağ biçimi ve tarayıcıdaki tahmini (`frames.js`, `mirror.js`), şantiyenin çizimi (`sight.js`, `site.js`, `ground.js`, `site-art.js`, `digger-art.js`, `works-art.js`), parça koyma ekranı (`place.js`), göstergesi (`board.js`, `yol.css`), sesi ve müziği (`noise.js`, `loop.js`, `havasi.js`)
- `public/yol-client.js`, `server/yol.js`: yarışın ekranı; maçın akışı, parçanın yerinin denetimi, hakedişler
- `public/parti/`: Parti oyunlarının ortak iskeleti: masa (`table.js`), kareler, tarayıcıdaki tahmin, sahne, ses. `server/parti.js` maçı yürütür
- `public/kalabalik/`: KALABALIK. Kartlar (`rules.js`), oyun ve botlar (`game.js`), çizim (`view.js`), yazılar (`about.js`), kart resimleri (`art.js`)
- `public/kepenk/`: TEK KEPENK, aynı düzende
- `public/camasir/`: KİRLİ ÇAMAŞIR, aynı düzende; kelimeler ve botların çizimleri `words.js` içinde
- `public/sonkat/`: SON KAT, aynı düzende
- `public/yakartop/`: YAKARTOP, aynı düzende
- `public/golf/`: MİNYATÜR GOLF, aynı düzende
- `public/kacak/`: KAÇAK KAT, aynı düzende
- `public/cevirme/`: ÇEVİRME. Semtin planı (`map.js`), kovalamacanın kuralları ve kartları (`chase.js`, `rules.js`), bot şoför ve zabıta (`wheel.js`), ağ biçimi ve tarayıcıdaki tahmini (`frames.js`, `mirror.js`), semtin çizimi (`view.js`, `ground.js`, `scene.js`, `art.js`), göstergesi (`hud.js`, `cevirme.css`), gecenin açılışı (`ride.js`), sesleri ve müziği (`noise.js`, `kacak.js`)
- `public/cevirme-client.js`, `server/cevirme.js`: gecenin ekranı ve defteri; maçın akışı, zabıta sırası, bağlantısı kopanın yerini tutan bot
- `public/durak-client.js`, `server/durak.js`: yarışın ekranı; maçın akışı, girdilerin sırası, seferin parası
- `public/derbi/`: GECE DERBİSİ. Maçın kuralları (`rules.js`, `match.js`), bot futbolcu (`bot.js`), ağ biçimi ve tarayıcıdaki tahmini (`frames.js`, `mirror.js`), çizimi (`view.js`, `art.js`), göstergesi (`hud.js`, `derbi.css`), tünelden çıkış (`ride.js`), sesleri ve marşı (`noise.js`, `mars.js`)
- `public/derbi-client.js`, `server/derbi.js`: maçın ekranı ve tuşları; akışı, primleri, bağlantısı kopanın yerini tutan bot. Girdilerin sırası SON DURAK ile ortaktır (`server/inbox.js`)
- `public/journey.js`, `public/loops.js`, `public/backdrop.js`, `public/scribe.js`: iki modun havasında ortak olanlar; yolculuğun kabuğu, çevre sesi motoru, panonun arkasındaki sahne, paylaşılan görsellerin yazısı
- `public/night.js`: PvP haritalarının zemini, duvarları, ışığı ve havası
- `public/stamps.js`: kamera yaklaşırken yavaşlatmasın diye resim olarak hazır tutulan yazılar
- `public/instruments.js`, `public/music.js`, `public/voltaj.js`: çalgılar, Mahalle ve Voltaj setlerinin besteleri; hepsi kodla üretilir, ses dosyası yoktur
- `server/tape.js` ve `public/replay.js`: son vuruş tekrarı. Sunucu turun son saniyelerini saklar, tur bitince herkese yollar
- `server/ledger.js`: maç kaydı ve özeti. `public/deck.js`: yasa destesi
- `public/taht/`: gece finali. Lobide seçilmediği için `MODES` listesinde sayılmaz (`FINALE`)
- `server/pack.js`: dosyaları sıkıştırıp sürümlü adresten yollar; ikinci girişte yeniden inmezler
- `server/evening.js` ve `public/evening.js`: oyun gecesinin puanları ve ekranları
- `public/sound.js`: efektler; `public/cues.js`: menü, uyarı ve geçiş seslerinin tarifi; `public/buttons.js`: hangi düğmenin üstüne gelince ve basınca ne ses vereceği
- `public/soundtrack.js`: hangi sahnede hangi müziğin çalacağı, geçişler ve müzik ayarı
- `ornekler/son-durak.html`: SON DURAK'ın yedi bot şoförle tek seferlik denemesi (`node ornekler/sun.js` ile, http://localhost:3140/ornekler/son-durak.html). Oyunun `public/durak/` kodunu kullanır
- `ornekler/yol-calismasi.html`: YOL ÇALIŞMASI'nın botlarla oynanan denemesi (http://localhost:3140/ornekler/yol-calismasi.html). Oyunun `public/yol/` kodunu kullanır
- `ornekler/sumo-hareket.html`: SUMO için üç hareket denemesi. Aşırma seçildi ve oyunda, Karşılama ile Çalım yalnızca burada: tek tek çalışılır, botlarla maçta açılıp kapatılır (http://localhost:3140/ornekler/sumo-hareket.html). Oyunun kurallarını kullanır, oyuna bağlı değildir
- `ornekler/emanet.html`: EMANET'in botlarla oynanan, yasasız denemesi (http://localhost:3140/ornekler/emanet.html). Oyunun `public/emanet/` ve `server/emanet-battle.js` kodunu kullanır
- `ornekler/hasimlar.html`: HASIMLAR'ın botlarla oynanan, yasasız denemesi (http://localhost:3140/ornekler/hasimlar.html). Oyunun `public/hasim/` ve `server/hasim-battle.js` kodunu kullanır
- `ornekler/hisar-nobeti.html`: HİSAR NÖBETİ'nin botlarla oynanan, yasasız denemesi (http://localhost:3140/ornekler/hisar-nobeti.html). Oyunun `public/hisar/` kodunu kullanır, ekranı `ornekler/nobet/main.js` içindedir
- `ornekler/divan.html`: DİVAN'ın botlarla oynanan denemesi (http://localhost:3140/ornekler/divan.html). Oyunun `public/divan/` kodunu kullanır, yasalar açılıp kapatılır
- `ornekler/cevirme.html`: ÇEVİRME'nin beş bot şoförle oynanan denemesi (http://localhost:3140/ornekler/cevirme.html). Oyunun `public/cevirme/` kodunu kullanır
- `ornekler/gece-derbisi.html`: GECE DERBİSİ'nin botlarla oynanan denemesi (http://localhost:3140/ornekler/gece-derbisi.html). Oyunun `public/derbi/` kodunu kullanır
- `ornekler/muzik.html`: müzikleri ayrı ayrı dinleme sayfası (`node ornekler/sun.js` ile, http://localhost:3140/ornekler/muzik.html adresinde açılır). Oyunun kodunu kullanır, iki seti karşılaştırır
- `ornekler/sesler.html`: efekt sesleri; tek tek ya da oyundaki sırasıyla dinlenir, aynı adresten açılır
- `ornekler/han-muzik.html`: lobideki han için altı parça, iki ayrı ekip; tek tek dinlemek için
- `ornekler/salon-muzik.html`: hanın altındaki kumar salonu için üç parça taslağı
- `ornekler/sefer.js`: FERMAN'ı dolmuştan maç sonuna, botlarla ve sahneden sahneye atlayarak deneme (`node ornekler/sefer.js`, http://localhost:3141). Oyunun kendisini çalıştırır
- `ornekler/ferman.html`: FERMAN'ın bilgisayara karşı tek savaşlık, yasasız denemesi. Oyunun `public/ferman/` kodunu kullanır
- `ornekler/ferman-tarz.html`: FERMAN için üç görsel tarzı (minyatür, canlı maket, gece masası) aynı savaş üstünde gösteren karşılaştırma sayfası

Testler: `npm test`

Deneme: `npm run deneme`. Bütün modları gerçek tarayıcıda (Edge ya da Chrome), iki ayrı oyuncu penceresiyle mahalleden başlatır; dolmuş, iki tur, yasa yazma (YOL ÇALIŞMASI'nda parça koyma), maç sonu ve mahalleye dönüş. Modlar üçer üçer oynanır, beş dakika kadar sürer (`AYNI=5` ile daha çoğu birden). Tarayıcıda ya da sunucuda tek hata çıkarsa, çizim durursa ya da ekran sunucuya yetişemezse geçmez. **Her pushtan önce çalıştırılır; geçmezse push yoktur.** Tek mod için `npm run deneme pvp`; `RESIM=klasör` her ekranın görüntüsünü yazar, `TUR=40` turları daha uzun oynatır, `LAW=kapali` maçları yasasız oynatır.

## Lisans

[PolyForm Noncommercial 1.0.0](LICENSE). Ticari olmayan her amaçla oynayabilir, değiştirebilir ve paylaşabilirsin. Kopyanın yanında `LICENSE` dosyası da gitsin. Ticari kullanım hakkı yalnızca proje sahibindedir, izin için ona ulaş.

Başkasına ait parçalar kendi lisansındadır: yazı tipleri (Barlow Condensed, Courier Prime) SIL Open Font License ile dağıtılır, lisansları `public/fonts` içinde. `npm install` ile inen paketlerin lisansı da kendilerine aittir.
