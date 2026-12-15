# KesimPro — Proje Anayasası (`GEMINI.md`)

## 1. Proje Kimliği
- **Vizyon:** Mobilya ve mutfak imalatçıları için Türkçe, mobil-öncelikli 2D/basit 3D çizim, otomatik kesim listesi, 2D giyotin levha kesim planı ve maliyet analizi uygulaması (**KesimPro**, `com.kesimpro.app`).
- **Yığın & Hedef:** **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Capacitor 9** (`android/`, `compileSdk/targetSdk 37`, `Gradle 9.8.2`) — tek kod tabanıyla **Web + Android**.
- **Canlı Hafıza (Source of Truth):** Proje durumu, kilit kararlar (nedenleriyle), denenip elenen yollar (hangi koşulda), sıradaki adım ve açık sorular **yalnızca** [docs/NOTLAR.md](docs/NOTLAR.md) içinde tutulur; tuzaklar ve öğrenme notları [docs/ogrendiklerim.md](docs/ogrendiklerim.md) dosyasındadır. Her bilginin tek bir evi olur; başka dosyalar kopyalamaz, işaret eder.

## 2. Çalışma Şeklimiz ve Ortak Dil (Togan & Antigravity)
- **Anlaşılır Kod & Sade Türkçe:** Her yeni yapı sade Türkçe ile açıklanır; gereksiz aşırı soyutlamadan (*overengineering*) ve ağır bağımlılık karmaşasından kaçınılır.
- **Soru vs Uygulama Sınırı:**
  - *"Sence?"*, *"Ne dersin?"*, *"Tartışalım"* → **Yalnızca fikir ve plan verilir; koda/dosyalara dokunulmaz.**
  - *"Onaylıyorum"*, *"Yapalım"*, *"Uygula"* → Onaylanan adım uygulanır ve doğrulanır.
- **Son Tuş Togan'da:** Açık talimat olmadan **asla `git commit` veya `git push` çalıştırılmaz.**
- **Hafıza & Devir Disiplini:**
  - Bir faz ya da adım bittiğinde veya önemli bir karar alındığında `docs/NOTLAR.md` hemen güncellenir (`Son güncelleme` tarihiyle).
  - Denenip elenen bir yol yazılırken **hangi koşulda elendiği** mutlaka belirtilir.
  - Oturum kapatılırken yeni sohbete yapıştırılacak kısa bir başlangıç mesajı hazırlanır.

## 3. Mimari Kırmızı Çizgiler
1. **Saf TypeScript Hesaplama Motorları (`src/engine/`):**
   - `cutlist.ts`, `nesting.ts` ve `costing.ts` React, DOM veya Capacitor bağımlılığı olmadan **saf fonksiyonlar** olarak yaşar ve `vitest` ile birim testten geçer.
   - UI bileşenleri (`src/components/`) kesim veya maliyet matematiğini kendi içinde tekrar hesaplamaz.
2. **Tek Doğru Kaynak (Kodda da):**
   - Varsayılan marangozluk ayarları (`DEFAULT_SETTINGS`), birim fiyatlar (`DEFAULT_PRICING`), renk paletleri (`CABINET_COLORS`), kategoriler (`CATEGORIES`) ve modül şablonları (`MODULE_TEMPLATES`) **yalnızca** [src/data/presets.ts](src/data/presets.ts) içinde tanımlanır; başka dosyalarda sabit olarak kopyalanmaz.
3. **Tek Kod Tabanı (`base: './'` + Capacitor 9):**
   - Koyu tema (`#111110` / `#D4A359`) ve dokunmatik mobil arayüz Web ve Android'de aynı `dist/` çıktısından çalışır.
   - Makineye özel yollar (`android/local.properties`, sabit `org.gradle.java.home` gibi) Git'e sokulmaz.
4. **Doğrulama Kapısı:**
   - Kod değişikliği yapılan oturumlarda (aksi istenmedikçe) `npx tsc --noEmit` ve `npx vitest run` sıfır hata ile geçer; Android paketlemede `npm run build; npx cap sync android` kullanılır.
