# Tarla — yerel çalıştırma

Node.js 22.12 veya üzeri gerekir.

Windows'ta `baslat.cmd` dosyasına çift tıklayın. Alternatif olarak:

```sh
npm install
npm run dev
```

Uygulama ve API aynı sunucuda, http://localhost:3000 adresinde çalışır.
Sunucuyu durdurmak için terminalde Ctrl+C kullanın.

`.env` içindeki PORT değeriyle portu değiştirebilirsiniz. Sunucu varsayılan olarak yalnızca bu bilgisayardan erişilebilir.

Simülatör, TikTok yayınına bağlanmadan çalışır. Gerçek TikTok bağlantısı, profil fotoğrafları ve YouTube müziği internet gerektirir. Gemini anahtarı gerekmez.

Kontroller:

```sh
npm run lint
npm run build
```

Derlenmiş sürümü yerelde çalıştırmak için önce `npm run build`, ardından `npm run start:prod` kullanın. Normal geliştirmede `npm run dev` yeterlidir.
