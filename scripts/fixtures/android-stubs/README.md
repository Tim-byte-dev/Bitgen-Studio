# Android API stand-ins (3.402.0)

Only for `scripts/test-finder402-java.js`: the bitGen Finder app (`mobile-finder/`) is compiled with plain `javac` against these classes,
because the build sandbox cannot download the Android SDK. Each method here has the real Android signature the app uses (checked by
hand against developer.android.com) - so a typo or a wrong type in the app fails here, but an API that behaves differently on a phone does
not. Never shipped, never part of the app. When the app uses a new Android class or method, add it here with its real signature.
