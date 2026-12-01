<div align="center">

# HOLLOWMERE
**Su altında kalmış geçidi aşın, Barrow Knight'ın darbesini savuşturun ve kemik odasına inin: tarayıcıda çalışan derli toplu bir aksiyon RPG.**

[![License](https://img.shields.io/badge/Code-Apache_2.0-blue.svg)](../../LICENSE)
[![Three.js](https://img.shields.io/badge/Three.js-0.169.0-black.svg)](../../package-lock.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6.svg)](../../package-lock.json)
[![Vite](https://img.shields.io/badge/Vite-6.4.3-646CFF.svg)](../../package-lock.json)
[![Tests](https://img.shields.io/badge/tests-54%20passed-brightgreen.svg)](#geliştirme)

[English](../../README.md) · [한국어](README.ko_KR.md) · [日本語](README.ja_JP.md) · [简体中文](README.zh_CN.md) · [繁體中文](README.zh_TW.md) · [Español](README.es.md) · [Deutsch](README.de_DE.md) · [Français](README.fr_FR.md) · [Português (Brasil)](README.pt_BR.md) · [Русский](README.ru_RU.md) · [Italiano](README.it_IT.md) · [Bahasa Indonesia](README.id_ID.md) · **Türkçe**

[Hemen oyna](https://hollowmere-two.vercel.app/) · [Hızlı başlangıç](#hızlı-başlangıç) · [Mimari](#mimari) · [Künye](../../CREDITS.md)

![Hollowmere — The Drowned Ossuary](../screenshots/hero.png)
</div>

> Bu belge [İngilizce özgün metnin](../../README.md) çevirisidir. İkisi çelişirse İngilizce sürüm geçerlidir.

> [!IMPORTANT]
> Apache-2.0 yalnızca kaynak kodu kapsar. Medya varlıkları [CREDITS.md](../../CREDITS.md) içindeki katmanlara ve kaynak kayıtlarına tabidir; o dosyalar için bu koşullar önceliklidir. Listede olmayan bir varlık serbestçe kullanılabilir değildir, yalnızca kaydedilmemiştir.

## Bu nedir

Hollowmere, tarayıcıda çalışan karanlık atmosferli izometrik bir aksiyon RPG dikey dilimidir. Yakın dövüşçü Reaver ya da menzilli Vessel'ı seçin, üç karşılaşma bölmesini temizleyin, iki fazlı Barrow Knight'ı devirin ve Drowned Ossuary'ye inin. Dövüş, ilerleme, kontrol noktaları, parry ve dört relic'lik ekipman sistemi tamamen belirlenimci sabit adımlı bir simülasyonun içinde çalışır; Three.js bu durumu sahiplenmeden yalnızca çizer. Bu, eksiksiz bir ticari oyun değil, derli toplu ve sonuna kadar oynanabilir bir dilimdir: iki bölge, bir patron ve taktığınız relic dışında meta ilerleme yok.

## Öne çıkanlar

- Tohumlanmış RNG ile çalışan belirlenimci 60 Hz simülasyon; her iki sınıf için oyunu baştan sona bitiren betiklenmiş bot'lar.
- Bu genel anlık görüntü üzerinde ölçülen, iki test dosyasında geçen 54 Vitest testi.
- Üç karşılaşma bölmesi, patron dahil dört düşman türü ve belirlenimci bir patron ödülüyle dört relic.
- Ayrık bir parry (`F`): 0,22 s pencere, 0,9 s bekleme ve saldırganda 0,55 s sersemleme — posture göstergesi yok, dolayısıyla doğru bir okuma tam olarak bir darbe değerinde.
- Sürümlenmiş yerel kayıt verisi: v1 ve v2 şemaları yüklenip güncel v3'e taşınır.
- Klavye/fare ve coarse-pointer dokunmatik kontroller, odak kaybında duraklatma, sessize alma, yakınlaştırma ve hareket azaltma tercihine duyarlı çizim.
- Ekran görüntüsü kapısının yakaladığı 10 kanonik tarayıcı fixture'ı; sıfır konsol ve sayfa hatası, ayrıca simülasyon ilerlemeyi bırakırsa başarısız olan bir liveness probe'u.
- Ürünle birlikte gelen 62 üçüncü taraf medya dosyası — 15 karakter, 27 ortam, 11 ses ve 9 parçacık dokusu — her biri [CREDITS.md](../../CREDITS.md) içinde CC0 olarak ve SHA-256 özetiyle kayıtlı.
- Seçilmiş CC0 modellerin, dokuların ve örneklerin yanında yordamsal geometri, VFX ve sentezlenmiş ses yedekleri de duruyor; böylece bir dosya yüklenemezse dilim yine çalışır.

## Ekran görüntüleri

| Barrow Knight'a karşı Vessel | Barrow Knight'ın çakma telegrafı |
|---|---|
| ![Barrow Knight yaklaşırken Hollowmere Causeway üzerinde büyü yapan Vessel](../screenshots/causeway-vessel.png) | ![Geçit üzerinde telegraflı bir çakmaya hazırlanan Barrow Knight](../screenshots/barrow-knight.png) |

| Kusursuz bir parry | Relics of the Mere |
|---|---|
| ![Barrow Knight'a karşı kusursuz parry yapan Reaver](../screenshots/perfect-parry.png) | ![Barrow Heart takılıyken dört relic'lik ekipman ekranı](../screenshots/relic-inventory.png) |

Beş görüntünün tamamı `npm run shots` ve `npm run relic-qa` çıktısından alınmış, düzenlenmemiş karelerdir; 1280 px genişliğe küçültülmüş ve [CREDITS.md](../../CREDITS.md) içinde özetleri kayda geçmiştir.

## Nasıl oynanır

Güncel web yapısını [hollowmere-two.vercel.app](https://hollowmere-two.vercel.app/) adresinde oynayabilirsiniz. İlerleme tarayıcının `localStorage` alanında tutulur; yeni bir yolculuk başlatmak seçili kayıt yuvasının üzerine yazar.

Masaüstü kontrolleri:

| Giriş | Eylem |
|---|---|
| `WASD` / yön tuşları | Kameraya göre hareket |
| Fare | Nişan alma |
| Sol fare tuşu | Birincil saldırı |
| `Q` | Cleave / Frost Nova |
| `F` | Parry |
| `Space` | Yuvarlanarak sıyrılma |
| `1` veya `R` | Flask |
| `E` | Shrine'ı tutuşturma |
| `Tab` | Relic ekipmanını açma |
| `Esc` | Duraklatma / paneli kapatma |
| `M` / `V` / tekerlek | Sessize alma / FPS katmanı / yakınlaştırma |

Dokunmatik cihazlarda yüzen bir hareket çubuğunun yanında saldırı-nişan, skill, parry, dodge, flask, shrine, pause ve relic düğmeleri belirir.

## Hızlı başlangıç

Ön koşullar: Node.js ve npm. Aşağıdaki komutlar Node.js `v26.3.1` ve npm `11.16.0` ile doğrulandı.

```bash
git clone <your-fork-url> hollowmere
cd hollowmere
npm ci
npm run dev
```

Vite'ın yazdırdığı yerel URL'yi açın. Hesap, veritabanı ya da ortam dosyası gerekmez.

## Mimari

```mermaid
flowchart LR
  I[Klavye, fare, dokunmatik veya bot] --> S[60 Hz belirlenimci simülasyon]
  C[Veri sözleşmeleri ve tohumlanmış RNG] --> S
  S --> E[Durum ve olaylar]
  E --> R[Three.js çizici ve HUD]
  E --> A[Örnek ve synth ses]
  S <--> V[Sürümlenmiş yerel kayıt]
  F[Fixture sorgu parametreleri] --> S
  F --> R
```

Bu ayrım, her şeyi taşıyan karardır. `src/sim/` DOM'dan bağımsızdır ve dövüşü, çarpışmayı, karşılaşmaları, ilerlemeyi, kayıtları, eşyaları ve bot kararlarını sahiplenir; Three.js'i hiçbir zaman import etmez. `src/render/` modeller, ara değerleme, VFX, HUD ve ses için simülasyon durumunu ve tick başına olay listesini tüketir, asla geri yazmaz. `src/main.ts` içindeki kabuk girişi, sabit adımlı biriktirici döngüsünü, menüleri, kayıt yuvalarını ve QA fixture'larını yönetir.

Bundan doğan iki sonuç dilimi test edilebilir kılıyor. Birincisi, savunma çözümlemesi `evade | parry | hit` döndüren tek bir yetkili işlevdir; bu yüzden sıyrılma dokunulmazlık kareleri, parry penceresi ve darbe sonrası dokunulmazlık çizici ile kurallar arasında çelişemez. İkincisi, yalnızca görsele hizmet eden bir RNG kıvılcımları ve kırıntıları sürer ve asla yetkili duruma geri beslenmez; böylece aynı tohum birebir yeniden oynanırken sunum canlı kalır. Fixture sorgu parametreleri simülasyonu doğrudan adlandırılmış on durumdan birine tohumlar; başsız bir tarayıcının patronun ikinci fazına oynayarak ulaşmadan o kareyi fotoğraflayabilmesini sağlayan da budur.

## Proje düzeni

```text
src/
  sim/                 belirlenimci kurallar, içerik, RNG, bot, eşyalar
    sim.ts             sabit adımlı tick, savunma çözümlemesi, olaylar
    content.ts         ayar sözleşmeleri, düşmanlar, bölmeler, engeller
    items.ts           dört relic ve ekipman etkileri
    bot.ts             oyunu baştan sona bitiren betiklenmiş karar politikası
    rng.ts             simülasyonun kullandığı tohumlanmış üreteç
  render/              Three.js sahnesi, modeller, HUD, VFX, ses
  main.ts              tarayıcı kabuğu, giriş, kayıtlar, fixture'lar
public/
  models/              seçilmiş CC0 karakter ve ortam dosyaları
  textures/fx/         yetenekler ve darbeler için seçilmiş CC0 parçacık dokuları
  audio/               seçilmiş CC0 ortam sesleri ve SFX
tests/                 belirlenimci simülasyon ve VFX yaşam döngüsü testleri
tools/                 shot.mjs, relic-qa.mjs, mobile-qa.mjs tarayıcı probe'ları
docs/
  screenshots/         bu README'nin kullandığı doğrulanmış kareler
  i18n/                çevrilmiş README kümesi ve dizini
index.html             oyun arayüzü ve dokunmatik kontrol kabuğu
```

## Nasıl inşa edildi

Bu dilim ne tamamen elle ne de tek bir istemle üretildi; yapay zekâ destekli bir sahip iş akışıyla ortaya çıktı ve süreç depoda görünür durumda.

- **Ajan rölesi.** İş bir Codex ↔ Claude rölesinden geçti: bir ajan sınırları belli bir şeridi uyguladı ya da denetledi, ikinci ajan davranışı ve kanıtı çapraz kontrol etti, sahibi de oynanış yargısını verdi. Rölenin denetim çıktıları özetlenip atılmak yerine [`docs/CODEX_AUX_REVIEW_2026-07-28.md`](../CODEX_AUX_REVIEW_2026-07-28.md) ve [`docs/CODEX_ASSET_RESEARCH_2026-07-28.md`](../CODEX_ASSET_RESEARCH_2026-07-28.md) dosyalarında korundu.
- **Görüşten önce belirlenimci kapılar.** `src/sim/` DOM'dan bağımsız olduğu için 54 test, dövüş, göç ve karşılaşma sonuçlarını milisaniyeler içinde tam olarak doğrulayabiliyor. Ajanlar ayarları yalnızca `src/sim/content.ts` içindeki veri sözleşmeleri üzerinden değiştirebilir; böylece bir gerileme, his tartışması yerine başarısız bir doğrulama olarak ortaya çıkar.
- **Ekran görüntüsü QA probe'ları.** `tools/shot.mjs` başsız bir tarayıcıyı 10 fixture boyunca sürer, herhangi bir konsol veya sayfa hatasında başarısız olur, ardından ısınma ve örnekleme yapan bir liveness probe'u çalıştırarak tick sayacı yükselmeyi bırakırsa başarısız olur. Testlerin göremediği arıza biçimini yakalayan da bu probe'dur: simülasyon ölmüşken donmuş bir kare çizmeye devam eden sahne. `tools/relic-qa.mjs` ve `tools/mobile-qa.mjs` ekipman, kayıt, klavye ve dokunmatik akışlarını aynı biçimde kapsar.
- **Varlık lisansı kapısı.** Medya kabulü fail-closed çalışır. Kaynak URL'si, lisans metni, kaynak bir Git deposuysa dondurulmuş upstream commit ve SHA-256 özeti kaydedilmeden hiçbir dosya ürüne giremez; dizin başına `PROVENANCE.md` dosyaları ile [`docs/CODEX_ASSET_SHA256_2026-07-28.txt`](../CODEX_ASSET_SHA256_2026-07-28.txt) ham kayıtlardır, [CREDITS.md](../../CREDITS.md) ise bunlardan türetilen geçerli sicildir.
- **Yayın kapıları.** Bu README elle bakımı yapılan bir metin değil. Sayfadaki her sayısal iddia, yayın claims kapısındaki bir komutla yeniden üretilir — dizin başına varlık sayıları, test dosyası sayısı, sicil satırı sayısı, çeviri sayısı, bölüm sayısı — ve bunlardan biri dosya ağacıyla örtüşmeyi bırakırsa yayın durdurulur.

## Geliştirme

```bash
npm run test       # 54 belirlenimci ve VFX testi
npm run build      # TypeScript denetimi + Vite üretim yapısı
npm run shots      # 10 kanonik kare + tarayıcı hatası ve liveness probe'u
npm run relic-qa   # relic/save/keyboard/parry tarayıcı akışları
npm run gate       # test + build + iki tarayıcı QA suite'i
```

`npm run shots` önce bir yapı gerektirir, çünkü `dist/` dizinini `vite preview` ile sunar. `npm run gate` bunları zaten doğru sırada çalıştırır.

Tarayıcı suite'leri katı port kullanan preview sunucuları başlatır. `4179` veya `4181` portları doluysa kapıyı `SHOT_PORT=4192 RELIC_QA_PORT=4193 npm run gate` gibi boş portlarla çalıştırın. [WHATWG engellenen port listesindeki](https://fetch.spec.whatwg.org/#port-blocking) portlardan kaçının — `4190` (ManageSieve) engellidir, dolayısıyla başsız tarayıcı o porta bağlanmış bir preview sunucusuna erişemez.

QA sorgu parametreleri şunlardır: `?seed=N`, `?save=slot`, `?fresh=1`, `?bot=1`, `?class=reaver|vessel`, `?fixture=p1|p2|p3|boss|bossrush|bossp2|inventory|victory|death|z2`, `?mute=1`, `?nofps=1` ve `?touch=1`. `window.__hm`, sınırlı probe'lar için güncel simülasyonu, mode, FPS ve version değerlerini dışa açar.

Katkılarda ayarlar olabildiğince veri sözleşmelerinde tutulmalı, davranış değişiklikleri için belirlenimci bir gerileme testi eklenmeli, `npm run gate` çalıştırılmalı ve her medya değişikliğinde [CREDITS.md](../../CREDITS.md) ile özet defteri güncellenmelidir.

## Yerelleştirme

İngilizce README esas alınan sürümdür. Çeviriler [`docs/i18n/`](./) altında bulunur ve [`README-INDEX.md`](README-INDEX.md) içinde dizinlenir. Komutları, yolları, özel adları, sayıları, bağlantıları ve ölçülmüş iddiaları o dosyayla eşzamanlı tutun; belgeler çeliştiğinde İngilizce olan kazanır.

## Künye

Geçerli dört katmanlı medya defteri ve onun öne çıkardığı kaynak belgeleri için [CREDITS.md](../../CREDITS.md) dosyasına bakın. Görsel, ses, doku ve modellerde varlığa özgü koşullar kod lisansından önce gelir.

## Lisans

Kaynak kodu [Apache License 2.0](../../LICENSE) ile lisanslanmıştır; değişiklik bildirimleri [NOTICE](../../NOTICE) dosyasında kayıtlıdır. Medya dosyaları Apache-2.0 kapsamında değildir ve [CREDITS.md](../../CREDITS.md) tarafından yönetilmeye devam eder.
