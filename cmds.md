adb devices
npm run download-models
npm run prepare-models   # needs: pip install onnx

npx expo prebuild --clean --platform android
npm run setup-android
npx expo run:android



cd attendance-thingy/android
./gradlew assembleDebug



-- to install it to device using adb
adb install -r app/build/outputs/apk/debug/app-debug.apk







# Android SDK location (required after prebuild --clean wipes android/local.properties)
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/platform-tools

# Java setup
export JAVA_HOME=$(/usr/libexec/java_home)


source ~/.zshrc

# If build says "SDK location not found", recreate local.properties:
# npm run setup-android
