# ASCII-обои

[![vibecoded](https://img.shields.io/badge/vibecoded-100%25-bdf29b?style=flat-square)](#вайбкод)
[![web demo](https://img.shields.io/badge/web%20demo-voshehz.github.io%2Fascii--oboi-bdf29b?style=flat-square)](https://voshehz.github.io/ascii-oboi/)
[![Android APK](https://img.shields.io/badge/download-APK%20v1.2.0-bdf29b?style=flat-square)](https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi.apk)
[![Android 8.0+](https://img.shields.io/badge/Android-8.0%2B-3ddc84?style=flat-square)](#android-версия)
[![license MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

**Пять живых 3D-сцен, нарисованных символами: от макарон до горизонта событий.** Терминальный интерфейс на русском, плотность символов, скорость, FPS, толщина линий и полная свобода в цветах — отдельно для символов и фона, с градиентами. Работает в вебе и в настоящих живых обоях для Android.

Проект существует в двух версиях из одного репозитория:

| | Веб-версия (PWA) | Android-приложение |
| --- | --- | --- |
| Где запускать | браузер на телефоне и компьютере | домашний экран и экран блокировки Android 8.0+ |
| Демо / загрузка | [voshehz.github.io/ascii-oboi](https://voshehz.github.io/ascii-oboi/) | [ascii-oboi.apk (v1.2.0)](https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi.apk) |
| Исходники | корень репозитория (`index.html`, `js/`, `style.css`) | [`android/`](android/README.md) |

![Пять сцен](screenshots/web-scenes.jpg)

## Возможности

- **5 сцен** — переключаются в разделе `01 / ФОРМА`:

  | Сцена | Код | Что это |
  | --- | --- | --- |
  | Макароны | `FUSILLI ×2` | две спиральные макаронины с z-буфером, освещением и искрами |
  | Кубы | `CUBES ×2` | два куба · чистый 3D-каркас |
  | Большой куб | `BIG CUBE` | один куб · фиксированная дистанция |
  | ДНК | `DNA HELIX` | двойная спираль · бесконечная диагональ |
  | Чёрная дыра | `EVENT HORIZON` | аккреционный диск, фотонное кольцо и звёздное поле |

- **Настройки** (сохраняются и переживают перезапуск):
  - плотность символов — 40–200 колонок по ширине;
  - скорость вращения — 1–40°/с;
  - частота кадров — 30 / 45 / 60 / 90 / 120 (фактически `min(выбранная, герцовка экрана)`);
  - толщина линий — 0.5–2.0x для кубов, ДНК и чёрной дыры;
  - **цвета** (`05 / ЦВЕТА`) — отдельно цвет символов и отдельно цвет фона, градиент включается независимо для символов и для фона (второй цвет + направление: вертикально, горизонтально, диагональ), кнопка сброса цветов.
- **Кадр без пустых полос**: символьная сетка всегда растянута от края до края экрана (остаток пикселей распределяется по столбцам и строкам), а сцены автоматически подстраиваются под соотношение сторон — спираль ДНК выходит за углы кадра, звёзды чёрной дыры заполняют весь экран.
- **Терминальная эстетика**: тёмно-зелёные панели, светло-зелёный акцент, моноширинный шрифт, скан-линии.
- **Уважение к системе**: `prefers-reduced-motion` (статичный кадр в вебе), клавиатурная навигация, `safe-area` для вырезов, понятные роли `radio`/`img`.
- **Чистый код без зависимостей**: ванильные HTML/CSS/JS + Canvas 2D, на Android — Java и системный `WallpaperService` (без Gradle, AndroidX и сторонних библиотек).

## Веб-версия

**Демо:** <https://voshehz.github.io/ascii-oboi/>

![Веб-интерфейс](screenshots/web-ui.jpg)

Цвета и градиенты — отдельно для символов и фона:

![Градиенты в веб-версии](screenshots/web-colors.jpg)

- Работает и по `file://` (просто откройте `index.html`), и по HTTP.
- Кнопка **«Применить как живые обои»** (или двойной клик по превью) разворачивает сцену на весь экран. Выход — `ESC` или клик.
- **PWA**: манифест, PNG-иконки 192/512, `apple-touch-icon` и service worker (`sw.js`, network-first с офлайн-кэшем). При раздаче по `localhost` или HTTPS приложение ставится на главный экран и открывается офлайн.
- Клавиатура: `↑`/`↓`/`←`/`→`, `Home`/`End` — выбор сцены; `←`/`→`, `Home`/`End` — частота кадров; ползунки — стрелками.
- При плотности выше ~150 на экранах с DPR=1 в узком превью клетка ограничена 2 px; если колонок помещается меньше выбранного, в шапке показывается фактическое число (`200 → 169 символов в окне`). В полноэкранном режиме доступны все 200.
- Цвета выбираются нативными color-picker'ами (`<input type="color">`), рядом показан HEX; фон и символы настраиваются независимо.

Локальный запуск:

```bash
python3 -m http.server 8123
# открыть http://127.0.0.1:8123
```

## Android-версия

**Скачать APK:** [последний релиз](https://github.com/voshehz/ascii-oboi/releases/latest) · прямая ссылка [`ascii-oboi.apk` (v1.2.0, ~260 КБ)](https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi.apk)

```bash
adb install -r ascii-oboi.apk
```

Или перекинуть APK на телефон и открыть (разрешить установку из неизвестных источников). Требования: **Android 8.0+** (minSdk 26, targetSdk 34).

| Настройки | Цвета и градиенты | Домашний экран (градиент) |
| --- | --- | --- |
| ![Android: настройки](screenshots/android-app.jpg) | ![Android: цвета](screenshots/android-colors.jpg) | ![Android: домашний экран](screenshots/android-home-gradient.jpg) |

- **Настоящие живые обои** (`WallpaperService`): пять сцен портированы на Java (`AsciiScenes.java`) один-в-один с веб-версией и рисуются нативно через атлас глифов, без WebView в фоне.
- **Экран настроек** — тот же терминальный интерфейс в WebView. Настройки (включая цвета и градиенты) через JS-мост `AsciiAndroid` уходят в `SharedPreferences`, и обои применяют их **на лету** — сменили сцену, цвет, градиент или толщину линий, вернулись на домашний экран, а там уже новая картинка.
- **Сетка от края до края**: и в вебе, и в движке обоев остаток пикселей после деления на колонки/строки распределяется по клеткам, поэтому пустых полос по бокам экрана нет при любом разрешении.
- **Кнопка «Применить как живые обои»** открывает системный выбор живых обоев сразу на этом приложении (с фолбэком на общий список).
- **Без разрешений**: ни INTERNET, ни доступа к файлам — только системная привязка `BIND_WALLPAPER`.
- Подробности, сборка и проверка — в [`android/README.md`](android/README.md).

## Как это устроено

- `js/grid.js` — `AsciiGrid`: измеряет шаг моноширинного шрифта, растягивает сетку точно на весь кадр (границы клеток округляются так, чтобы последняя колонка/строка заканчивалась ровно на краю), печёт глифы рампы ` .:-=+*#%@` в атлас и собирает кадр блитами (`drawImage` вместо `fillText` на каждую клетку). Для градиента символов атлас содержит 64 квантованные ступени цвета, для фона используется `CanvasGradient`.
- `js/scenes.js` — пять сцен: поверхность спиральных трубок с z-буфером и освещением; каркасные кубы с перспективой; двойная спираль ДНК с пунктирными перемычками; 2600 частиц аккреционного диска с кеплеровской скоростью, доплером и фотонным кольцом. `resScale` держит толщину штрихов пропорционально кадру при разной плотности.
- `js/app.js` — состояние, интерфейс, лимитер FPS, `localStorage`, полноэкранный режим, `prefers-reduced-motion` и мост `window.AsciiAndroid` для WebView (в вебе не активен).
- `android/app/src/main/java/ru/asciioboi/app/` — `AsciiScenes.java` (порт сцен), `AsciiGrid.java` (атлас и рендер), `AsciiWallpaperService.java` (цикл на `Handler.postDelayed` с восстановлением после пересоздания поверхности), `MainActivity.java` (WebView + мост), `WallpaperConfig.java`.
- `android/build.sh` — сборка APK без Gradle: `aapt2 → javac → d8 → zipalign → apksigner`.

Структура репозитория:

```
.
├── index.html, style.css, js/      # веб-версия (корень = GitHub Pages)
├── manifest.webmanifest, sw.js     # PWA
├── icon.svg, icon-*.png            # иконки
├── screenshots/                    # скриншоты для README
├── android/                        # Android-проект (см. android/README.md)
├── CHANGELOG.md                    # история версий
└── LICENSE                         # MIT
```

## Вайбкод

**Это стопроцентный вайбкод.** Приложение целиком написано ИИ-агентом в [OpenCode](https://opencode.ai) (модель DeepSeek V4.1 Flash) по короткому запросу «Сможешь также?» и присланному видео с демонстрацией ASCII-обоев. Человек поставил задачу, выбрал, что публиковать, и попросил выложить результат.

Как это проверялось без ручного кодинга:

- два раунда адверсариального ревью субагентом-критиком (лимитер FPS, плотность на DPR=1, обрезка кубов в портрете, ключи `Object.prototype` в настройках, гонки фуллскрина, safe-area и т.д. — всё исправлено);
- автотесты в Chromium через Playwright: все сцены, 40–200 колонок, DPR 1/2, вёрстка 320–1600 px, PWA/офлайн, `reduced-motion`;
- паритет Java-порта с веб-версией: посимвольное совпадение кадров 40/40 прогонов (5 сцен × 8 состояний/разрешений).
- проверка на эмуляторе Android 14: установка, выбор живых обоев, работа на домашнем экране, смена сцен на лету, устойчивость к перезапуску лаунчера и выключению экрана.

## Промо-ролик

Для соцсетей есть вертикальный рекламный ролик **1080×1920, 30 fps, 33 с**: [`promo/ascii-oboi-promo.mp4`](promo/ascii-oboi-promo.mp4) ([скачать из релиза](https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi-promo.mp4)), обложка — [`promo/cover.jpg`](promo/cover.jpg).

[![Обложка промо-ролика](promo/cover.jpg)](promo/ascii-oboi-promo.mp4)

Вся графика в ролике отрисована настоящим движком приложения (`js/grid.js` + `js/scenes.js`), музыка синтезирована кодом (108 BPM, синтвейв). Исходники композиции и готовые тексты для публикации — в [`promo/README.md`](promo/README.md).

## Changelog и релизы

История изменений — в [`CHANGELOG.md`](CHANGELOG.md). Каждая новая версия публикуется в [Releases](https://github.com/voshehz/ascii-oboi/releases) с приложенным APK; веб-версия обновляется из ветки `main` через GitHub Pages.

Как выпускается следующая версия:

1. Поднять `versionCode`/`versionName` в `android/app/src/main/AndroidManifest.xml` и `android/build.sh`, дописать раздел в `CHANGELOG.md`.
2. Собрать APK: `cd android && ./build.sh` → `android/dist/ascii-oboi.apk`.
3. Закоммитить и запушить в `main` — веб-версия обновится на GitHub Pages автоматически.
4. Опубликовать релиз: `gh release create vX.Y.Z android/dist/ascii-oboi.apk --title "ASCII-обои vX.Y.Z" --notes-file …` (имя файла ассета остаётся `ascii-oboi.apk`, поэтому ссылка `/releases/latest/download/ascii-oboi.apk` всегда ведёт на последнюю версию).

## Лицензия

[MIT](LICENSE) © 2026 voshehz

---

### English

**ASCII live wallpapers** — five animated 3D ASCII scenes (fusilli pasta, cubes, big cube, DNA helix, black hole) rendered entirely with characters. Available as a zero-dependency **web app / PWA** ([live demo](https://voshehz.github.io/ascii-oboi/)) and a native **Android live wallpaper** (`WallpaperService`, Android 8.0+, [download APK](https://github.com/voshehz/ascii-oboi/releases/latest/download/ascii-oboi.apk)).

Density (40–200 columns), rotation speed, FPS (30–120), line thickness (0.5–2.0x), foreground/background colors and independent gradients (vertical / horizontal / diagonal) are configurable and persist; Android settings update the live wallpaper on the fly. The character grid always fills the whole screen edge to edge — no empty side stripes at any resolution. This project is **100% vibecoded** — fully written by an AI agent (OpenCode + DeepSeek V4.1 Flash) from a short prompt, reviewed by a critic subagent, and tested in Chromium and on an Android 14 emulator. MIT licensed.
