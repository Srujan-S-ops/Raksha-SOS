# Raksha release shrinking (R8).
# Capacitor's own consumer rules keep every class that extends com.getcapacitor.Plugin and its
# @PluginMethod methods, which covers RakshaEmergency, RakshaSettings, RakshaDeviceAuth, RakshaPinKey.
# App code reads JSON with org.json (no reflection) and registers its receivers and service in the
# manifest, which R8 keeps automatically.

# Keep line numbers for readable crash stack traces in the Play Console; hide the source file name.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# @capacitor-firebase/authentication has optional Facebook sign-in code. Raksha enables only the
# phone provider (capacitor.config.ts) and doesn't ship the Facebook SDK, so these are never loaded.
-dontwarn com.facebook.CallbackManager$Factory
-dontwarn com.facebook.CallbackManager
-dontwarn com.facebook.FacebookCallback
-dontwarn com.facebook.login.LoginManager
