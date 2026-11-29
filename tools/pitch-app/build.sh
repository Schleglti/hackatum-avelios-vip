#!/bin/sh
# Builds "AMI Pitch.app" next to this script: the deck in a window with microphone, speech recognition and sound allowed.
set -e
cd "$(dirname "$0")"
APP="AMI Pitch.app"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -o "$APP/Contents/MacOS/AMI Pitch" main.swift -framework WebKit -framework AVFoundation -framework Speech
cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>AMI Pitch</string>
  <key>CFBundleDisplayName</key><string>AMI Pitch</string>
  <key>CFBundleIdentifier</key><string>com.christo.amipitch</string>
  <key>CFBundleExecutable</key><string>AMI Pitch</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSMicrophoneUsageDescription</key><string>Emma listens to you during the pitch.</string>
  <key>NSSpeechRecognitionUsageDescription</key><string>Emma understands what you say during the pitch.</string>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsArbitraryLoads</key><true/><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
# the app icon: the AMI cap from the website
if [ -f ../../web/site/favicon.png ]; then
  ICON=$(mktemp -d)/AppIcon.iconset; mkdir -p "$ICON"
  for s in 16 32 128 256 512; do sips -z $s $s ../../web/site/favicon.png --out "$ICON/icon_${s}x${s}.png" >/dev/null 2>&1 || true; done
  iconutil -c icns "$ICON" -o "$APP/Contents/Resources/AppIcon.icns" 2>/dev/null || true
fi
codesign --force --deep --sign - --entitlements entitlements.plist "$APP"
echo "built: $(pwd)/$APP"
