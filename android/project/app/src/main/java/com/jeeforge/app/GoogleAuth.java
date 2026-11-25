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
                            } catch (Exception e) { r.fail("error", "Bad Google answer"); }
                        } else r.fail("error", "Unexpected sign-in answer");
                    }
                    @Override public void onError(GetCredentialException e) {
                        if (e instanceof GetCredentialCancellationException) r.fail("cancelled", null);
                        else if (e instanceof NoCredentialException) r.fail("no_account", null);
                        else r.fail("error", e.getMessage());
                    }
                });
    }

    static void signOut(Context c) {
        CredentialManager.create(c).clearCredentialStateAsync(new ClearCredentialStateRequest(), new CancellationSignal(), ContextCompat.getMainExecutor(c),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override public void onResult(Void v) { }
                    @Override public void onError(ClearCredentialException e) { }
                });
    }
}
