# Mobil Video Stüdyosu

Mobil öncelikli görsel, ses ve video üretim çalışma alanı.

## İlk sürüm
- Mobil uyumlu çalışma alanı
- Çoklu görsel seçimi ve sürükle-bırak yükleme
- Görsel seçme ve sıralama
- Görsel başına 1–60 saniye gösterim süresi
- 9:16, 16:9 ve 1:1 önizleme oranları
- Görseli alana sığdırma veya alanı doldurma
- Seçili görseli 90 derece döndürme
- Yakınlaştırma (%50–200)
- Parlaklık ve kontrast ayarı (%50–150)
- Görsel düzenleme ayarlarını tek dokunuşla sıfırlama
- Metin seslendirme önizlemesi (tarayıcının sunduğu konuşma sesleriyle)
- Dil, ses karakteri, konuşma hızı, ton ve ses seviyesi kontrolleri
- MP3/WAV ve tarayıcının desteklediği ses dosyalarını projeye yükleme
- Yüklenen ses için oynatıcı, videoda başlangıç zamanı ve kesim aralığı ayarları
- Görseller için etkileşimli zaman çizelgesi ve sürükle-bırak sıralama
- Zaman çizelgesinde oynatma, duraklatma ve konum seçimi
- Görsel ve ses kliplerinin süreye göre görsel yerleşimi
- FFmpeg WebAssembly ile tarayıcıda MP4 video üretimi
- 9:16, 16:9 ve 1:1 formatlarında HD (720p) ve Full HD (1080p) dışa aktarma
- Görsel başına döndürme, yakınlaştırma, parlaklık ve kontrast ayarlarını çıktı karesine işleme
- İsteğe bağlı ses dosyasını kırpma ve video içinde gecikmeli başlatma

> Proje adı, video oranı, görseller, görsel ayarları, seslendirme metni ve ayarları ile yüklenen ses dosyası ve kesim tercihleri IndexedDB kullanılarak aynı tarayıcı ve cihazda otomatik kaydedilir. Bu kayıt bulut senkronizasyonu değildir; tarayıcı verileri silinirse proje de silinebilir.

## Video dışa aktarma notları
FFmpeg WebAssembly çekirdeği ilk dışa aktarma sırasında unpkg CDN üzerinden yüklenir. MP4 üretimi kullanıcının tarayıcısında gerçekleşir; yüksek çözünürlük ve uzun projeler yüksek bellek/işlem gücü gerektirebilir. Ses ve görsel dosyaları sunucuya gönderilmez.

## Yerel geliştirme
Node.js 20.9 veya üzeri gerekir.
```bash
npm install
npm run dev
```
http://localhost:3000

## Yol haritası
1. Görsel stüdyosu
2. Gerçek TTS servisiyle ses dosyası üretimi ve indirme
3. Zaman çizelgesinde gerçek ses-görsel senkronizasyonu ve altyazı
4. Arka plan müziği, ses seviyesi ve geçiş efektleri
5. Video geçiş efektleri, altyazı ve daha gelişmiş ses miksajı
6. Kalıcı proje ve medya depolama

## Mimari hedef
Next.js + React + TypeScript; TTS için değiştirilebilir servis katmanı; tarayıcı tarafında FFmpeg WebAssembly ile MP4 üretimi; ileride sunucu tarafı dışa aktarma ve kalıcı medya depolama. Gizli anahtarlar istemci tarafına konulmamalıdır.
