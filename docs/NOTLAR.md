# KesimPro: Notlar (Source of Truth)
Son güncelleme: 15.12.2026

> Çalışma kuralları ve mimari kırmızı çizgiler için [../GEMINI.md](../GEMINI.md), tuzaklar ve öğrenme notları için [./ogrendiklerim.md](./ogrendiklerim.md), kurulum ve çalıştırma komutları için [../README.md](../README.md) dosyasına bak.

## Faz Durumu
| Faz | Ne | Durum |
|---|---|---|
| **Faz 0** | Altyapı & Yığın: React 19, TypeScript, Vite 6 (`base: './'`), Tailwind CSS v4, Capacitor 9 (`com.kesimpro.app`, `compileSdk/targetSdk 37`), koyu atölye teması (`#111110` / `#D4A359`) | ✅ Tamamlandı (`15.12.2026`) |
| **Faz 1 (MVP)** | 5 kategori (`Mutfak`, `Banyo`, `Vestiyer`, `TV Ünitesi`, `Gardırop`) + 2 örnek proje (`localStorage` kalıcılığı), interaktif **2D Cephe + hafif 3D Bakış**, modül editörü, saf TS motorlar (`cutlist` + `nesting` 2D giyotin + `costing`), PDF / CSV / WhatsApp dışa aktarım, `5/5` Vitest birim testi, Android Studio projesi & `app-debug.apk` (`5.1 MB`) derleme doğrulaması | ✅ Tamamlandı (`15.12.2026`) |
| **Faz 1.5 (Repo & Hafıza)** | Public GitHub reposu (`nyks000/kesim-pro`), `.gitignore` hijyeni, `GEMINI.md` anayasası, `docs/NOTLAR.md` (Source of Truth) ve `docs/ogrendiklerim.md` kurulumu | ✅ Tamamlandı (`15.12.2026`) |
| **Faz 2 (Sıradaki)** | Togan'ın ileteceği yeni özellikler ve iyileştirme adımları | ⏳ Planlanacak |

## Kilitlenen Kararlar (Neden'iyle)
- **Ağır 3D CAD / Blender & AI Render şimdilik kapsam dışı (`15.12.2026`):** Yunus Abi'nin onayıyla ilk sürümde ağır 3D sahne ve yapay zekâ render çıkarıldı; ana ürün akışı (kategori seçimi → duvar ölçüsü & modül ekleme → 2D cephe / hafif 3D izometrik bakış → kesim listesi → 2D levha planı → maliyet & PDF) tam çalışır kuruldu.
- **Tek kod tabanı: React + Vite + Tailwind + Capacitor 9 (`15.12.2026`):** Tarayıcıda anlık geliştirme/test (`npm run dev`) ve Android Studio üzerinden gerçek APK çıktısı aynı koddan üretiliyor; SVG tabanlı 2D cephe, levha kesim diyagramı ve donut grafik bakımı bu yığında çok hızlı.
- **Saf TypeScript motorlar (`src/engine/`) + Vitest (`15.12.2026`):** Marangozluk mm hesapları (`cutlist.ts`), giyotin kesim yerleşimi (`nesting.ts`) ve maliyet dağılımı (`costing.ts`) UI'dan tamamen ayrı saf fonksiyonlar olarak tutuldu; `5/5` otomatik testle korunuyor.
- **Malzeme gruplu 2D Giyotin Kesim (`nesting.ts`, `15.12.2026`):** Parçalar `govde` (`18 mm`), `kapak` (`18 mm`) ve `arkalik` (`8 mm`) olarak ayrı tabakalara `MAXAS` giyotin bölme kuralıyla, `kerfMm`, `trimMm`, `grainLock` ve plakaya sığmayan parça uyarısı (`unplacedParts`) ile yerleştirilir.
- **PDF Türkçe karakter koruması (`pdfSafe`, `export.ts`, `15.12.2026`):** `jsPDF`'nin yerleşik Helvetica fontu Android WebView/tarayıcıda Türkçe özel karakterleri bozmasın diye PDF tablosunda güvenli ASCII dönüşümü uygulanır; mobilde `navigator.share` öncelikli, yoksa indirme yedekli çalışır.
- **Repo hijyeni (`15.12.2026`):** `node_modules/`, `dist/`, `*.apk`, `android/local.properties`, `android/build/` ve Windows makinesine özel sabit `org.gradle.java.home` satırı repoya sokulmadı.

## Denenip Elenenler (Hangi Koşulda)
- **Sıfırdan Native Kotlin/Compose veya Flutter:** Flutter makinede kurulu değildi; hızlı hatır işi MVP için 2D SVG/grafik/PDF tarafında geliştirme süresini uzatacağı için elendi. **Koşul:** Kısa sürede hem web hem Android APK çıkarılması gereken ilk MVP fazı (`15.12.2026`).
- **Expo Go tabanlı React Native:** Kullanıcıda doğrudan Android Studio kurulu olduğu ve dış kullanıcıya APK verileceği için ekstra Expo Go kurulum bağımlılığına gerek görülmedi. **Koşul:** PC'de Android Studio `2026.1.3` + SDK `37` kurulu (`15.12.2026`).
- **Global `JAVA_HOME` (JDK 17) ile Gradle 9.8.2 derlemesi:** `error: invalid source release: 21` hatası verdi; Android Studio'nun kendi JBR'si (`OpenJDK 25.0.2`) kullanılarak `BUILD SUCCESSFUL` alındı. **Koşul:** Windows ortamında global `JAVA_HOME = Microsoft JDK 17` iken (`15.12.2026`).

## Sabitler & Sistem Referansları (Tek Ev İşaretçisi)
- Marangozluk varsayılanları (`DEFAULT_SETTINGS`), birim fiyatlar (`DEFAULT_PRICING`), renkler, kategoriler ve modül şablonları: [src/data/presets.ts](../src/data/presets.ts) *(burada kopyalanmaz)*.
- Lokal proje depolama anahtarı: `kesimpro_projects_v1` ([src/store/useProjects.ts](../src/store/useProjects.ts)).
- Android yapılandırması: `com.kesimpro.app`, Capacitor `9.2.0`, `compileSdkVersion = 37`, `targetSdkVersion = 37`, `Gradle 9.8.2` ([android/variables.gradle](../android/variables.gradle)).

## Sıradaki Adım
Togan'ın paylaşacağı sonraki özellik ve revizyon adımlarını netleştirip `Faz 2` olarak planlamak ve uygulamak.

## Açık Sorular
- İlk sürüm test edildikten sonra hangi ekran veya özelliklerde öncelikli değişiklik istenecek?
- Atölye özelinde marangozluk kurallarında (bant kalınlık düşümü, kapak derzi, arkalık kanalı, L/köşe modül) ek hassasiyet gerekecek mi?
- İleride bulut proje kaydı, kullanıcı hesabı veya gerçek 3D/AI render fazı açılacak mı?
