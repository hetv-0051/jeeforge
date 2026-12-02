# JEEForge: no reflection-based bridge (the page talks to Android through androidx.webkit WebMessageListener).
-keep class com.jeeforge.app.** { *; }

# v8.2.3 safety net for Google sign-in in RELEASE (Play) builds. Credential Manager finds its Google Play services provider
# by class name at run time. The library ships a keep rule for the main class; these keep the whole provider package and
# Google ID classes too, as Android's Credential Manager guide lists.
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
-keep class com.google.android.libraries.identity.googleid.** { *; }
-keep class androidx.credentials.** { *; }
-dontwarn com.google.android.libraries.identity.googleid.**
