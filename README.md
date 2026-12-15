# KesimPro

Mobilya ve mutfak imalatçıları için geliştirilmiş **mobil-öncelikli** tasarım, otomatik kesim listesi, 2D giyotin levha kesim planı ve maliyet analizi uygulaması (Web + Capacitor Android).

> Canlı proje hafızası ve faz durumu için [docs/NOTLAR.md](docs/NOTLAR.md), geliştirme kuralları için [GEMINI.md](GEMINI.md) dosyasına bakın.

## Özellikler
- **5 Kategori & Hazır Şablonlar:** Mutfak, Banyo, Vestiyer, TV Ünitesi ve Gardırop kategorileri; başlangıçta 2 hazır örnek proje (`localStorage` kalıcılığı).
- **2D Cephe & Hafif 3D Bakış:** Duvar ölçüsü girişi, doluluk çubuğu, modül seçme/ekleme/düzenleme, renk paleti ve tek tuşla izometrik 3D önizleme.
- **Otomatik Kesim Listesi:** 18 mm gövde/kapak, 8 mm arkalık, kapak boşluğu, çekmece kasası, evye üst kayıtları, baza ve 4 yönlü PVC kenar bandı göstergesi.
- **2D Giyotin Levha Planı:** `2100×2800` / `1830×3660` plaka seçimi, testere payı (`kerf`), tıraş payı (`trim`), damar yönü kilidi, fire taramalı SVG levha yerleşimi ve verim oranı.
- **Maliyet Analizi & Dışa Aktarım:** Donut grafik, kalem kalem TL dağılımı, metretül hesabı, canlı düzenlenebilir birim fiyatlar; **PDF**, **CSV/Excel** ve **WhatsApp** özeti paylaşımı.

## Teknoloji Yığını
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, jsPDF
- **Test:** Vitest
- **Mobil (Android):** Capacitor 9 (`android/`)

## Kurulum ve Çalıştırma

### Web / Tarayıcıda Geliştirme
```powershell
npm install
npm run dev
```
Tarayıcıda mobil görünüm için **F12 → Cihaz / Telefon simgesi**ne tıklayın. Aynı Wi-Fi'daki telefondan açmak için `npm run dev -- --host` kullanabilirsiniz.

### Testler
```powershell
npx tsc --noEmit
npm test
```

### Android Studio & APK
```powershell
npm run build
npx cap sync android
```
Ardından **Android Studio** ile `android/` klasörünü açıp emülatörde veya cihazda çalıştırabilirsiniz.

> **Windows Notu:** Global `JAVA_HOME` JDK 17 ise CLI'dan Gradle 9.8.2 çalıştırmadan önce Android Studio'nun Java 21+ JBR yolunu kullanın:
> `$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"`
