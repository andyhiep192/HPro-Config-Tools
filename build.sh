#!/bin/bash
set -eu
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
J="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p out/classes
mkdir -p out/manifest
sed '1s/<manifest /<manifest package="io.andyhiep.apkit" android:versionCode="8" android:versionName="1.3-rc2" /;1a <uses-sdk android:minSdkVersion="26" android:targetSdkVersion="34"/>' src/main/AndroidManifest.xml > out/manifest/AndroidManifest.xml
java com.sun.tools.javac.Main -source 8 -target 8 -classpath "$J:libs/jsch.jar" -d out/classes src/main/java/io/andyhiep/apkit/*.java
d8 --min-api 26 --lib "$J" --output out libs/jsch.jar $(find out/classes -name '*.class')
aapt package -f -M out/manifest/AndroidManifest.xml -S src/main/res -A src/main/assets -I "$J" -F out/raw.apk
(cd out; zip -q raw.apk classes.dex)
zipalign -f 4 out/raw.apk out/aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:KSPASS --out ../HPro-Config-Tools-1.3-rc2.apk out/aligned.apk
apksigner verify --verbose ../HPro-Config-Tools-1.3-rc2.apk
go-winres make --arch amd64
GOOS=windows GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags='-s -w -H=windowsgui' -o ../HPro-Config-Tools-1.3-rc2.exe .
