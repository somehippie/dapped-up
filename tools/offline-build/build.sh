#!/usr/bin/env bash
# Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
# SPDX-License-Identifier: Apache-2.0
# Builds a signed APK with Ubuntu's own Android packages: no Android Studio, no Gradle, no Google
# servers. It's for a machine that can't reach them. Everywhere else, use Gradle.
#
#   sudo apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java libasm-java junit4 default-jdk-headless
#   tools/offline-build/build.sh
#
# Signs with signing/keystore.properties if it's there; otherwise makes a throwaway key.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
out=$root/build/offline
android=/usr/lib/android-sdk/platforms/android-23/android.jar
asm=/usr/share/java/asm.jar
version_name=$(sed -n 's/.*versionName = "\(.*\)".*/\1/p' "$root/app/build.gradle.kts")
version_code=$(sed -n 's/.*versionCode = \([0-9]*\).*/\1/p' "$root/app/build.gradle.kts")
quiet() { "$@" 2>&1 | grep -vE 'Picked up|^Note:|^warning: \[options\]|^[0-9]+ warnings?$' || true; }

rm -rf "$out" && mkdir -p "$out"/{tool,stubs,classes,tests,gen,dex}

# 1. Android 6's library plus the later calls we use
quiet javac -cp $asm -d "$out/tool" "$here/NewerCalls.java"
quiet java -cp "$asm:$out/tool" NewerCalls $android "$out/newer.jar"
quiet javac -source 8 -target 8 -Xlint:-options -bootclasspath "$out/newer.jar" -d "$out/stubs" $(find "$here/stubs" -name '*.java')

# 2. Resources, manifest and assets
aapt2 compile --dir "$root/app/src/main/res" -o "$out/res.zip"
sed 's/<manifest /<manifest package="io.github.somehippie.card" /' "$root/app/src/main/AndroidManifest.xml" > "$out/AndroidManifest.xml"
aapt2 link -o "$out/base.apk" -I $android --manifest "$out/AndroidManifest.xml" --java "$out/gen" \
  -A "$root/app/src/main/assets" --min-sdk-version 26 --target-sdk-version 36 \
  --version-code "$version_code" --version-name "$version_name" "$out/res.zip"

# 3. Code, checked against those libraries, then the tests
java_main=$(find "$root/app/src/main/java" "$out/gen" -name '*.java')
javac -source 8 -target 8 -Xlint:all,-options,-serial -bootclasspath "$out/stubs:$out/newer.jar" -d "$out/classes" $java_main 2>&1 | grep -v 'Picked up' || true
test -f "$out/classes/io/github/somehippie/card/MainActivity.class"
junit=/usr/share/java/junit4.jar:/usr/share/java/hamcrest.jar
quiet javac -cp "$out/classes:$junit" -d "$out/tests" $(find "$root/app/src/test/java" -name '*.java')
java -cp "$out/tests:$out/classes:$junit" org.junit.runner.JUnitCore \
  $(cd "$root/app/src/test/java" && find . -name '*Test.java' | sed 's|^\./||; s|\.java$||; s|/|.|g') 2>&1 | grep -v 'Picked up'

# 4. Package, align, sign
dalvik-exchange --dex --min-sdk-version=26 --output="$out/dex/classes.dex" "$out/classes" 2>&1 | grep -v 'Picked up' || true
(cd "$out/dex" && zip -q -j "$out/base.apk" classes.dex)
zipalign -f 4 "$out/base.apk" "$out/aligned.apk"
props=$root/signing/keystore.properties
if [ -f "$props" ]; then
  get() { sed -n "s/^$1=//p" "$props"; }
  store=$root/$(get storeFile) pass=$(get storePassword) alias=$(get keyAlias)
else
  echo "No signing key found: using a throwaway one. This build can't update an installed copy." >&2
  store=$out/throwaway.jks pass=throwaway alias=key
  quiet keytool -genkeypair -keystore "$store" -storepass $pass -alias $alias -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Test key"
fi
PASS=$pass apksigner sign --ks "$store" --ks-key-alias "$alias" --ks-pass env:PASS --key-pass env:PASS \
  --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
  --out "$root/build/Dapped-Up-$version_name.apk" "$out/aligned.apk" 2>&1 | grep -v 'Picked up' || true
apksigner verify --min-sdk-version 26 "$root/build/Dapped-Up-$version_name.apk" 2>&1 | grep -v 'Picked up' || true
ls -la "$root/build/Dapped-Up-$version_name.apk"
