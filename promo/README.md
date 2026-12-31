# Промо-ролик «ASCII-обои»

Вертикальный рекламный ролик для соцсетей (Reels / Shorts / TikTok / VK Клипы): **1080×1920, 30 fps, 33.3 с**, H.264 High + AAC, оригинальная синтвейв-музыка (синтезируется кодом, без сторонних сэмплов).

| | |
| --- | --- |
| Видео | [`ascii-oboi-promo.mp4`](ascii-oboi-promo.mp4) (также в ассетах релиза v1.2.0) |
| Обложка | [`cover.jpg`](cover.jpg) |
| Исходники композиции | [`promo.html`](promo.html), [`promo.css`](promo.css), [`promo.js`](promo.js) |
| Рендер кадров | [`render.js`](render.js) (Playwright/Chromium → JPEG-кадры → ffmpeg) |
| Музыка | [`music.js`](music.js) (чистый Node.js, пишет `music.wav`: 108 BPM, A minor, 15 тактов) |

## Таймлайн

| Время | Блок | Что происходит |
| --- | --- | --- |
| 0.0–4.4 с | Титул | Терминальный фон из живой ДНК, «ASCII-ОБОИ», слоган «Пять живых 3D-сцен из символов», пилюли Android 8+ / Web PWA / MIT |
| 4.4–15.6 с | 5 сцен | Полноэкранные сцены по одной на такт музыки: ДНК → Чёрная дыра → Макароны → Кубы → Большой куб; LIVE-бейдж, подписи, счётчик 01/05, прогресс-бар |
| 15.6–20.0 с | Настройки | Превью с живой сменой плотности 96 → 200 колонок, карточки: плотность, скорость, частота кадров 30–120, толщина линий |
| 20.0–24.4 с | Цвета | Градиенты символов и фона на лету: терминальная палитра → синтвейв → кибер → матрица; HEX-свотчи и переключатели обновляются в реальном времени |
| 24.4–28.9 с | Android | Макет телефона с домашним экраном: живые обои (ДНК → Чёрная дыра) меняются на лету, часы, иконки, док |
| 28.9–33.3 с | CTA | Иконка, «ASCII-ОБОИ», ссылка `github.com/voshehz/ascii-oboi`, пилюли, «100% вайбкод · сделано ИИ», призыв поставить звезду |

Вся графика рендерится настоящим движком приложения (`../js/grid.js` + `../js/scenes.js`), поэтому ролик показывает реальные сцены, а не заранее записанные видео.

## Пересобрать

Нужны Node.js, Playwright с Chromium и `ffmpeg` (путь к модулю Playwright можно задать через `PLAYWRIGHT_MODULE`).

```bash
cd promo
node render.js preview 1.8,8.4,22.0,26.6,31.8   # быстрые кадры в /tmp/opencode/promo-preview
node render.js frames                           # 1000 кадров в promo/frames/ (~3–5 мин)
node render.js all                              # всё сразу: кадры + музыка + ascii-oboi-promo.mp4
```

Композиция детерминирована: `window.renderAt(t)` рисует кадр для момента `t`, поэтому ролик воспроизводим кадр-в-кадр. Музыка меняется правкой `music.js`; при желании `music.wav` можно заменить своим треком.

## Тексты для публикации

**Reels / TikTok / Shorts (RU):**

> Твои обои — это код. ⚡
> Пять живых 3D-сцен из символов: макароны, кубы, ДНК и чёрная дыра. Без картинок — только текст.
> Цвета и градиенты для символов и фона — отдельно. Android 8+ и веб-PWA. Бесплатно, открытый код (MIT).
> 🤖 100% вайбкод: сделано ИИ.
> 🔗 github.com/voshehz/ascii-oboi
> #ascii #обои #живыеобои #android #vibecoding #synthwave #программирование #дизайн

**English caption:**

> Your wallpaper is literally code. ⚡ 5 live 3D scenes made of ASCII characters — DNA, black hole, pasta, cubes. Custom colors & gradients for glyphs and background, on the fly. Native Android live wallpaper + web PWA. Free & open source (MIT). 100% vibecoded by AI.
> 🔗 github.com/voshehz/ascii-oboi
> #ascii #livewallpaper #android #vibecoding #synthwave #opensource

**Короткое название для YouTube Shorts:** `ASCII-обои — живые 3D-обои из символов (vibecoded)`

**Описание для YouTube:**

> ASCII-обои — пять живых 3D-сцен, нарисованных символами: макароны, кубы, большой куб, ДНК и чёрная дыра. Настройки плотности, скорости, FPS, толщины линий, а также цвета и градиенты символов и фона — отдельно и на лету. Есть веб-версия (PWA) и настоящие живые обои для Android 8.0+. Бесплатно, MIT. 100% вайбкод.
> Демо: https://voshehz.github.io/ascii-oboi/
> APK: https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi.apk
> Код: https://github.com/voshehz/ascii-oboi
