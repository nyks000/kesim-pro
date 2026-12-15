# Öğrendiklerim & Tuzak Defterim (`ogrendiklerim.md`)

> Her yeni kavram öğrendiğinde veya bir hatayı çözdüğümüzde buraya kendi cümlelerinle 1-2 satır ekle.

## Başlangıç Notları (Faz 0–1 — 15.12.2026)
- **Capacitor 9 & `JAVA_HOME` Tuzağı (`invalid source release: 21`):** Capacitor 9 (`compileSdk 37`) Java 21+ istiyor. Bilgisayarda global `JAVA_HOME` JDK 17'yi gösteriyorsa CLI üzerinden `gradlew.bat` hata verir. Çözüm: Android Studio içinde derlemek veya PowerShell'de geçici olarak `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"` ayarlamak (makineye özel yolu repo `gradle.properties`'ine gömmeden).
- **Vite `base: './'` Şartı (Android WebView):** Capacitor `dist/` klasörünü Android `assets/public` içine dosya yoluyla koyar. `vite.config.ts` içinde `base: './'` yazılmazsa `/assets/...` yolları WebView'da bulunamaz ve uygulama beyaz ekranda kalır.
- **`npm run dev` Çalışma Dizini Hatası (`ENOENT: package.json`):** PowerShell `C:\Users\togan` dizininde açıldığında `npm run dev` hata verir; önce `cd C:\Users\togan\Belgeler\GitHub\kesim-pro` ile proje klasörüne girmek gerekir.
- **2D Giyotin Kesim vs Rastgele Kutu Yerleştirme:** Mobilya atölyesinde levha boydan boya (giyotin mantığıyla) kesilir ve plakaya sığmayan büyük parçalar sonsuz döngüye girmesin diye baştan `unplacedParts` listesine ayrılmalıdır.
- **`jsPDF` Türkçe Karakter Tuzağı:** Varsayılan Helvetica fontu `ğ, ş, ı, İ, ç, ö, ü` harflerini Android'de bozuk basar; özel font gömülene kadar `pdfSafe()` dönüştürücüsü ile temiz ASCII çıktı alınır.
