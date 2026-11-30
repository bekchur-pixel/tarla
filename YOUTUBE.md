# YouTube Live: Tarla + Yayıncı

Panelde **YouTube Live** sekmesi tarla ve konuşan karakterin birleşik ekranını açar. TikTok bağlantısı ayrı çalışmaya devam eder.

1. Google Cloud projesinde **YouTube Data API v3** etkinleştirin.
2. API anahtarı oluşturun ve YouTube Data API v3 ile sınırlandırın. İstekleri yerel Node sunucusu yaptığı için web sitesi/referrer kısıtlı anahtar kullanmayın.
3. Anahtarı paneldeki şifre alanına girin veya `.env` dosyasına `YOUTUBE_API_KEY=...` ekleyip sunucuyu yeniden başlatın. Panel anahtarı tarayıcı depolamasına veya diske kaydetmez; bağlantı açıkken sunucu belleğinde kullanılır.
4. Sohbeti açık, erişilebilir bir canlı yayın başlatın. Video bağlantısını girip **YouTube’a bağlan** düğmesine basın. Kanal bağlantısı yerine video bağlantısı gerekir.

## Oyundaki karşılıkları

- `katıl`: kişisel çiftçi oluşturur. Sonraki yorumlar mevcut sohbet çarpanı kurallarını kullanır.
- İzleyici adı, profil fotoğrafı ve mesaj alınır. Aynı adlı kanalların karışmaması için oyuncu adında kanal kimliğinin son sekiz karakteri kullanılır.
- Super Chat ve Super Sticker: mevcut hediye katılımı/teşekkür sistemine gider. Parasal tutar oyunda jeton gibi yorumlanmaz.
- Beğeni: API beğenen kişinin kimliğini bildirmez. Video beğenilerindeki **yeni net artış**, seçenek açıksa mevcut çiftçilerin hepsine 9 saniyelik hız desteği verir. Sahte kullanıcı oluşturulmaz, kişisel teşekkür okunmaz. Video istatistikleri yaklaşık dakikada bir güncellenir; bu anlık veya kişi başına bir olay değildir.
- İlk bağlantıdaki sohbet geçmişi ve mevcut beğeni sayısı yalnızca başlangıç noktasıdır, oyun aksiyonu tetiklemez. Yeniden bağlanırken de eski hediyeler tekrar oynatılmaz.
- Tüm aboneler, izleyici giriş/çıkışları ve beğenenlerin isimleri bu bağlantıdan alınmaz.

## Gecikme ve kota

Bu modül resmî REST `liveChatMessages.list` yöntemiyle okur. Varsayılan aralık 15 saniyedir ve panelden 10–60 saniye arasında seçilebilir. API'nin verdiği `pollingIntervalMillis` daha büyükse o beklenir. 15 saniyede saatte yaklaşık 1.200 sohbet kotası, ayrıca video istatistikleri için yaklaşık 60 kota kullanılır. Google Cloud kotasını takip edin; API hataları panelde görünür. Daha düşük gecikme ve daha az kota için Google'ın `streamList` sunucu akışı gelecekte alternatif taşıyıcı olarak eklenebilir.

Resmî kaynaklar:
- https://developers.google.com/youtube/v3/live/docs/liveChatMessages/list
- https://developers.google.com/youtube/v3/live/docs/liveChatMessages/streamList
- https://developers.google.com/youtube/v3/docs/videos

Testler sahte API yanıtlarıyla geçmiş/duble olay engelleme, kota hatası, bağlantı kesme ve ortak hız desteğini doğrular. Gerçek yayın testi için API anahtarı ve açık yayın gerekir.
