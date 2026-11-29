package com.jeeforge.app;

import android.app.Activity;
import android.content.Context;
import android.os.CancellationSignal;

import androidx.core.content.ContextCompat;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException;
import androidx.credentials.exceptions.GetCredentialUnsupportedException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

/**
 * "Continue with Google" with the phone's own account picker (Credential Manager). Google does not allow its web
 * sign-in page inside apps, so the page gets a Google ID token from here and signs in to Firebase with it.
 * Needs the Web client ID (JF_CONFIG.googleWebClientId) and this app's SHA-1 added in Firebase (Android app).
 */
final class GoogleAuth {
    private GoogleAuth() {}

    static void signIn(Activity a, String clientId, Bridge.Reply r) {
        if (!clientId.matches("[0-9]+-[A-Za-z0-9_]+\\.apps\\.googleusercontent\\.com")) { r.fail("config", "Google sign-in is not set up"); return; }
        GetCredentialRequest req = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(clientId).build())
                .build();
        CredentialManager.create(a).getCredentialAsync(a, req, new CancellationSignal(), ContextCompat.getMainExecutor(a),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse res) {
                        Credential c = res.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(c.getData());
                                r.ok(new JSONObject().put("idToken", g.getIdToken()));
                            } catch (Exception e) { r.fail("error", "BAD_GOOGLE_ANSWER"); }
                        } else r.fail("error", "UNEXPECTED_CREDENTIAL_TYPE");
                    }
                    // v8.1: the message is Credential Manager's error TYPE (no account data), shown short and logged by
                    // the page; "config" / "error" make the page fall back to Google sign-in in Chrome (Custom Tab).
                    @Override public void onError(GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) r.fail("cancelled", e.getType());
                        else if (e instanceof NoCredentialException) r.fail("no_account", e.getType());
                        else if (e instanceof GetCredentialProviderConfigurationException || e instanceof GetCredentialUnsupportedException) r.fail("config", e.getType());
                        else r.fail("error", e.getType());
                    }
                });
    }

    /** v8.1 fallback: Firebase's Google sign-in in a Chrome Custom Tab (Google allows it in real Chrome, not in WebViews).
     *  The page made the nonce and keeps it; Chrome comes back with intent://auth?c=<one-time code> (MainActivity). */
    static void signInBrowser(Activity a, String nonce, Bridge.Reply r) {
        if (!nonce.matches("[A-Za-z0-9_-]{22,128}")) { r.fail("bad_request", null); return; }
        android.net.Uri u = android.net.Uri.parse(MainActivity.ORIGIN + "/app-signin.html#n=" + nonce);
        try {
            androidx.browser.customtabs.CustomTabsIntent t = new androidx.browser.customtabs.CustomTabsIntent.Builder()
                    .setShowTitle(true).setUrlBarHidingEnabled(false).build();
            t.launchUrl(a, u);
            r.ok(true);
        } catch (android.content.ActivityNotFoundException e) {
            // No browser at all: nothing can show Google's sign-in.
            r.fail("no_browser", "NO_BROWSER");
        }
    }

    static void signOut(Context c) {
        CredentialManager.create(c).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), ContextCompat.getMainExecutor(c),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(ClearCredentialException e) { }
                });
    }
}
