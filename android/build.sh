#!/usr/bin/env bash
# Сборка APK «ASCII-обои» без Gradle: aapt2 + javac + d8 + zipalign + apksigner.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/sdk}}"

# JDK: JAVA_HOME из окружения или локальная установка
if [ -z "${JAVA_HOME:-}" ]; then
  for d in "$HOME"/Android/jdk-17* "$HOME"/Android/jdk-21*; do
    if [ -x "$d/bin/javac" ]; then export JAVA_HOME="$d"; break; fi
  done
fi
if [ -z "${JAVA_HOME:-}" ] || [ ! -x "$JAVA_HOME/bin/javac" ]; then
  echo "Не найден JDK (нужен javac 17+). Укажите JAVA_HOME." >&2
  exit 1
fi

PLATFORM_VERSION="${PLATFORM_VERSION:-android-34}"
BUILD_TOOLS_VERSION="${BUILD_TOOLS_VERSION:-34.0.0}"
PLATFORM_JAR="$SDK/platforms/$PLATFORM_VERSION/android.jar"
BT="$SDK/build-tools/$BUILD_TOOLS_VERSION"
if [ ! -f "$PLATFORM_JAR" ] || [ ! -x "$BT/aapt2" ]; then
  echo "Не найден Android SDK ($PLATFORM_JAR или $BT/aapt2)." >&2
  echo "Установите: sdkmanager \"platforms;$PLATFORM_VERSION\" \"build-tools;$BUILD_TOOLS_VERSION\"" >&2
  exit 1
fi

APP="$ROOT/app/src/main"
RES="$APP/res"
ASSETS="$APP/assets"
MANIFEST="$APP/AndroidManifest.xml"
JAVA_SRC="$APP/java"
BUILD="$ROOT/build"
DIST="$ROOT/dist"
KS_DIR="$ROOT/keystore"
KS="$KS_DIR/ascii-oboi.jks"
KS_PASS="asciioboi"

# Синхронизируем веб-интерфейс из корня репозитория (index.html, style.css, js/)
WEB_SRC="${WEB_SRC:-$ROOT/..}"
if [ -f "$WEB_SRC/index.html" ] && [ -f "$WEB_SRC/style.css" ] && [ -d "$WEB_SRC/js" ]; then
  mkdir -p "$ASSETS/www/js"
  cp "$WEB_SRC/index.html" "$WEB_SRC/style.css" "$ASSETS/www/"
  cp "$WEB_SRC"/js/*.js "$ASSETS/www/js/"
  echo "==> веб-интерфейс синхронизирован из $WEB_SRC"
fi

rm -rf "$BUILD"
mkdir -p "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" "$DIST" "$KS_DIR"

echo "==> aapt2 compile"
"$BT/aapt2" compile --dir "$RES" -o "$BUILD/res.zip"

echo "==> aapt2 link"
"$BT/aapt2" link \
  -o "$BUILD/base.apk" \
  -I "$PLATFORM_JAR" \
  --manifest "$MANIFEST" \
  -R "$BUILD/res.zip" \
  -A "$ASSETS" \
  --java "$BUILD/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 34 \
  --version-code 3 \
  --version-name 1.2 \
  --auto-add-overlay

echo "==> javac"
mapfile -t SOURCES < <(find "$JAVA_SRC" "$BUILD/gen" -name '*.java' | sort)
"$JAVA_HOME/bin/javac" \
  -source 1.8 -target 1.8 -Xlint:-options -encoding UTF-8 \
  -bootclasspath "$PLATFORM_JAR" -classpath "$PLATFORM_JAR" \
  -d "$BUILD/classes" "${SOURCES[@]}"

echo "==> d8"
mapfile -t CLASSES < <(find "$BUILD/classes" -name '*.class' | sort)
"$BT/d8" --lib "$PLATFORM_JAR" --min-api 26 --output "$BUILD/dex" "${CLASSES[@]}"

echo "==> package"
python3 - "$BUILD/base.apk" "$BUILD/dex/classes.dex" "$BUILD/unsigned.apk" <<'PY'
import shutil, sys, zipfile
src, dex, out = sys.argv[1:4]
shutil.copyfile(src, out)
with zipfile.ZipFile(out, 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(dex, 'classes.dex')
PY

echo "==> zipalign"
"$BT/zipalign" -f -p 4 "$BUILD/unsigned.apk" "$BUILD/aligned.apk"

if [ ! -f "$KS" ]; then
  echo "==> создаю keystore"
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KS" \
    -storepass "$KS_PASS" -keypass "$KS_PASS" -alias asciioboi \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=ASCII Oboi, OU=Dev, O=ASCII Oboi, L=Home, C=RU" >/dev/null 2>&1
fi

echo "==> apksigner"
"$BT/apksigner" sign \
  --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" --ks-key-alias asciioboi \
  --out "$DIST/ascii-oboi.apk" "$BUILD/aligned.apk"

echo "==> verify"
"$BT/apksigner" verify --verbose "$DIST/ascii-oboi.apk" | sed -n '1,8p'
"$BT/aapt2" dump badging "$DIST/ascii-oboi.apk" | sed -n '1,6p'
ls -lh "$DIST/ascii-oboi.apk"
echo "Готово: $DIST/ascii-oboi.apk"
