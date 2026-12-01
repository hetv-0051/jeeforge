# JEEForge: no reflection-based bridge (the page talks to Android through androidx.webkit WebMessageListener).
-keep class com.jeeforge.app.** { *; }

# v8.2.3 Google sign-in in RELEASE (Play) builds. Credential Manager finds its Google Play services provider by class
# name at run time; R8 (minifyEnabled) removed it, so "Continue with Google" failed only in the Play build while the
# debug test APK worked. These are the rules Android's Credential Manager guide asks for.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
-keep class com.google.android.libraries.identity.googleid.** { *; }
-keep class androidx.credentials.** { *; }
-dontwarn com.google.android.libraries.identity.googleid.**
