# Öğrendiklerim & Tuzak Defterim (`ogrendiklerim.md`)

> Her yeni kavram öğrendiğinde veya bir hatayı çözdüğümüzde buraya kendi cümlelerinle 1-2 satır ekle.

## Başlangıç Notları (Faz 0–1 — 15.12.2026)
- **Capacitor 9 & `JAVA_HOME` Tuzağı (`invalid source release: 21`):** Capacitor 9 (`compileSdk 37`) Java 21+ istiyor. Bilgisayarda global `JAVA_HOME` JDK 17'yi gösteriyorsa CLI üzerinden `gradlew.bat` hata verir. Çözüm: Android Studio içinde derlemek veya PowerShell'de geçici olarak `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"` ayarlamak (makineye özel yolu repo `gradle.properties`'ine gömmeden).
- **Vite `base: './'` Şartı (Android WebView):** Capacitor `dist/` klasörünü Android `assets/public` içine dosya yoluyla koyar. `vite.config.ts` içinde `base: './'` yazılmazsa `/assets/...` yolları WebView'da bulunamaz ve uygulama beyaz ekranda kalır.
- **`npm run dev` Çalışma Dizini Hatası (`ENOENT: package.json`):** PowerShell `C:\Users\togan` dizininde açıldığında `npm run dev` hata verir; önce `cd C:\Users\togan\Belgeler\GitHub\kesim-pro` ile proje klasörüne girmek gerekir.
- **2D Giyotin Kesim vs Rastgele Kutu Yerleştirme:** Mobilya atölyesinde levha boydan boya (giyotin mantığıyla) kesilir ve plakaya sığmayan büyük parçalar sonsuz döngüye girmesin diye baştan `unplacedParts` listesine ayrılmalıdır.
- **`jsPDF` Türkçe Karakter Tuzağı:** Varsayılan Helvetica fontu `ğ, ş, ı, İ, ç, ö, ü` harflerini Android'de bozuk basar; özel font gömülene kadar `pdfSafe()` dönüştürücüsü ile temiz ASCII çıktı alınır.

## Faz 2 Notları (3D Parametrik Motor — 15.12.2026)
- **React 19 + `@react-three/fiber` Uyumu:** React 19 ile `@react-three/fiber` v8 uyumsuzdur; mutlaka v9+ (`@react-three/fiber@9.8.2` + `@react-three/drei@10.7.9`) kullanılmalıdır.
- **3D Mobilya İçin Blender Gerekmez:** Mutfak/dolap parçaları dikdörtgen levhalar olduğu için ölçülerden saf TS ile kutu/menteşe koordinatı (`cabinet3d.ts`) üretmek hem milimetrik kesim listesiyle %100 tutarlı olur hem de birim testle doğrulanabilir.
- **Çevrimdışı Prosedürel Doku & WebGL Koruması:** `@react-three/drei <Text>` gibi dışarıdan font indiren bileşenler yerine bellek-içi `CanvasTexture` kullanmak Android WebView'da internet olmadan da temiz çalışır; ayrıca `<Canvas>` etrafındaki `ErrorBoundary` WebGL desteklemeyen cihazda 2D görünüme düşer.

## Faz 3 Notları (3D Sürükleme, L-Oda & CAD UI — 16.12.2026)
- **3D Sahnede Raycast Sürükleme + `OrbitControls` Kilidi:** Dolaba basıldığı anda (`onPointerDown`) `OrbitControls.enabled = false` yapılmazsa kullanıcı dolabı sürüklerken kamera da döner; `pointerup` anında tekrar açılmalı ve `5px` altı tıklamalar seçim (`onSelect`) olarak ayrılmalıdır.
- **L-Oda Sağ Duvar Dönüşümü (`-Math.PI / 2`):** Three.js'de sağ duvar grubunu `rotation.y = -Math.PI / 2` çevirince yerel `+X` (dolap genişliği) dünya `+Z` boyunca ilerler, yerel `+Z` (kapak yönü) ise odanın içine (`-X`) bakar.
- **Playwright / WebView Genişlik Tuzağı:** Gömülü test tarayıcısında `setViewportSize` fiziksel pencere genişliğinin (`~760px`) üstüne çıkarılırsa sağ taraftaki (`x > 760`) butonlar ekran dışı kalıp fare tıklamasını alamaz; arayüz testleri her zaman fiziksel panel genişliğinde veya responsive `md:` kırılımlarına uygun yapılmalıdır.

## Faz 3.5 Notları (3D Çakışma Engeli, 4 Duvar Oda & Ankastre Fırın Nişi — 16.12.2026)
- **Çakışma Kontrolünde Gövde + Kapak Payı:** Sadece `depthCm` (`58 cm`) ile AABB hesaplanınca dik köşede kapak/tezgah kalınlığı (`1.8–2 cm`) gözden kaçıp komşu duvara çarpabiliyordu; `effectiveD = Math.ceil(d + 1.8)` eklenince `60 cm` köşe dönüşü milimetrik kurtuldu.
- **4 Duvarlı Odada Oto-Cutaway (`RoomWallMesh`):** Kapalı odada `360°` dönerken kameranın önündeki duvar sahneyi kapatmasın diye her karede kameranın duvar düzlemine göre dışarıda olup olmadığı kontrol edilip yalnız drywall gövdesi gizlenir; süpürgelik çizgisi ve dolaplar görünür kalır.
- **Ankastre Boy Dolapta Kapak Çakışması:** Fırın modülüne tam boy `doorAreaH` ve arkaya/öne siyah kutu konduğunda kapak açıkken bile siyah blok görünüyordu; fırın bandı (`72–132 cm`) kapaktan muaf tutulup sabit alt/üst ara tablayla ayrılınca gerçek marangozluk kesim listesiyle de birebir uyuştu.

## Faz 3.6 Notları (Oda Ölçü Slider'ları, Oda Kapısı & Güvenli Oda Daraltma — 16.12.2026)
- **Slider ile Oda Küçültmede İkili Arama (Binary Search) Kilidi:** Oda genişliği/uzunluğu range slider'ıyla `360 cm`'den `200 cm`'ye hızlıca sürüklenirken `fitProjectToRoomBounds` önce kenardaki dolap/kapıları çakışmasız içeri kaydırır; artık sığmıyorsa ikili aramayla en dar geçerli ölçüde (`örn. 305 cm`) pürüzsüzce durur.
- **Oda Kapısı AABB Geçiş Hacmi:** Kapı yalnız duvar yüzeyinde `5 cm` kalınlıkta değil, `in_*` / `out_*` açılış yönüne göre odaya doğru `62–75 cm` geçiş hacmiyle AABB kutusuna alınır; böylece kapı önüne yanlışlıkla alt/boy dolap konulması engellenir.

## Faz 3.7 Notları (Z-Fighting Düzeltmesi, Vektör Logo & Mobil Optimizasyon — 16.12.2026)
- **Zemin Titremesi (`Z-Fighting`) ve `gridHelper` Taşması:** `planeGeometry` (`y = +0.001`) ile üst yüzü tam `+0.001`'e denk gelen çerçeve kutusu çakışıyordu; katı zemin levhası `boxGeometry` üstü `y = 0`, çevre çerçeveleri dış kenarlara ayrı şeritler halinde, alt stüdyo zemini ise `y = -0.045`'e alınınca titreme tamamen kayboldu. Ayrıca Three.js `<gridHelper>` daima kare çizdiği için duvar genişliği yüksekliği geçtiğinde tavandan dışarı taşıyordu; özel `BufferGeometry` dikdörtgen `WallGridLines` bunu duvara tam hizaladı.
- **Mobil Dokunmatik WebGL + `camera.near`:** Mobil GPU'larda depth buffer hassasiyeti daha düşük olduğundan `near = 0.05` yerine `0.15` seçildi, 3D sahneye `touch-none` verildi ve range slider tutamakları (`cad-slider`, `18×18px`) parmakla sürüklemeye uygun büyütüldü.
- **CSS `overflow-x: hidden` + `overscroll-behavior-y: contain` Scroll Kilidi:** `body` üzerinde `overflow-x: hidden` kullanıldığında CSS spesifikasyonu gereği `body` için `overflow-y` gizli olarak `auto`'ya zorlanır ve `overscroll-behavior-y: contain` ile birlikte tekerlek/dokunmatik kaydırma `html`'e geçemeyip sayfayı kilitler. Yatay taşmayı kaydırma konteyneri açmadan önlemek için `body { overflow-x: clip; }` ve `html { overscroll-behavior-y: none; }` kullanılmalıdır.

## Faz 4 Notları (Tam Ekran 3D, Çift Parmak Koruması & Ev Kaplamaları — 18.12.2026)
- **Çift Parmak (`OrbitControls` Pinch-Zoom) vs Tek Parmak Dolap Sürükleme:** Dokunmatikte ilk `pointerdown` anında `OrbitControls.enabled = false` yapılırsa `OrbitControls` birinci parmağı kendi iç listesine alamaz ve ikinci parmak geldiğinde pinch-zoom çalışmaz. Çözüm: `touch` için `OrbitControls`'u açık bırakıp `8px` tek parmak sürükleme eşiği aşılınca kilitlemek; `touchstart`/`pointerdown` içinde `touches.length >= 2` görüldüğü anda aktif dolap sürüklemesini iptal edip başlangıç koordinatını geri yüklemek.
- **Dinamik `CanvasTexture` Bellek Temizliği:** Duvar/zemin rengi veya kaplaması her değiştiğinde yeni `THREE.CanvasTexture` üretildiği için önceki dokuların `useEffect(() => () => tex.dispose(), [tex])` ile temizlenmesi mobil WebGL bellek sızıntısını önler.
- **Windows PowerShell 5.1 `.ps1` ExecutionPolicy Engeli:** Sistemde `npx.ps1` / `npm.ps1` engelli ise doğrudan `npm.cmd`, `npx.cmd` ve `.\node_modules\.bin\tsc.cmd` çalıştırılır.
