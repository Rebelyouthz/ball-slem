#!/usr/bin/env bash
# Makes the Android app out of dist-android. Needs a JDK and the Android SDK (platform 35, build-tools 35.0.1), and nothing else.
#   ANDROID_HOME=… KEYSTORE=… KEYPASS_FILE=… tools/android/build.sh <version> <number> <out.apk>
# The key is what lets a phone install a new version over the old one. Keep it outside the repository, and never lose it.
set -euo pipefail
cd "$(dirname "$0")/../.."
name=$1 number=$2 out=$(realpath -m "$3")
jar=$ANDROID_HOME/platforms/android-35/android.jar
bt=$ANDROID_HOME/build-tools/35.0.1
[ -d "$bt" ] || bt=$ANDROID_HOME/build-tools/android-15
[ -f dist-android/index.html ] || { echo 'First: npm run build:android' >&2; exit 1; }
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{gen,classes,assets}
cp -al "$PWD/dist-android" "$work/assets/game" 2>/dev/null || cp -r dist-android "$work/assets/game"
"$bt/aapt2" compile --dir android/res -o "$work/res.zip"
# What is already packed is stored as it is: it starts faster, and films can be read in parts.
"$bt/aapt2" link -I "$jar" --manifest android/AndroidManifest.xml -A "$work/assets" --java "$work/gen" --min-sdk-version 26 --target-sdk-version 35 \
  --version-code "$number" --version-name "$name" -0 webp -0 bin -0 woff2 -0 mp4 -0 mp3 -0 png -0 jpg -o "$work/raw.apk" "$work/res.zip"
javac -nowarn -Xlint:-options -encoding UTF-8 -source 8 -target 8 -bootclasspath "$jar:$bt/core-lambda-stubs.jar" -d "$work/classes" $(find android/src "$work/gen" -name '*.java')
"$bt/d8" --release --lib "$jar" --min-api 26 --output "$work" $(find "$work/classes" -name '*.class')
(cd "$work" && zip -q raw.apk classes.dex)
"$bt/zipalign" -f -P 16 4 "$work/raw.apk" "$work/flat.apk"
"$bt/apksigner" sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS_FILE" --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --out "$out" "$work/flat.apk"
rm -f "$out.idsig"
"$bt/apksigner" verify --verbose "$out" | head -4
ls -la "$out"
