package com.jeeforge.app;

import android.app.Activity;
import android.content.Context;

import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Google Play Billing for plans (one-time products; ids and their plan/term live in plans.config.json "play").
 * The app only starts the purchase and passes Google's purchase token to the page; the SERVER checks it with Google,
 * grants the plan and consumes it (backend/lib/play.js). obfuscatedAccountId = sha256(Firebase uid) ties the purchase
 * to the JEEForge account.
 */
final class PlayBilling implements PurchasesUpdatedListener, Billing {
    private final BillingClient client;
    private final Bridge bridge;
    private final Map<String, ProductDetails> details = new HashMap<>();

    PlayBilling(Context c, Bridge bridge) {
        this.bridge = bridge;
        client = BillingClient.newBuilder(c.getApplicationContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
    }

    @Override public void close() { try { client.endConnection(); } catch (Exception ignored) { } }

    private interface Ready { void run(); }

    private void whenReady(Ready ok, Bridge.Reply r) {
        if (client.isReady()) { ok.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult res) {
                if (res.getResponseCode() == BillingClient.BillingResponseCode.OK) ok.run();
                else r.fail(res.getResponseCode() == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE ? "unavailable" : "play_error", res.getDebugMessage());
            }
            @Override public void onBillingServiceDisconnected() { }
        });
    }

    @Override public void products(List<String> ids, Bridge.Reply r) {
        if (ids.isEmpty()) { r.ok(new JSONArray()); return; }
        whenReady(() -> {
            List<QueryProductDetailsParams.Product> ps = new ArrayList<>();
            for (String id : ids) ps.add(QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build());
            client.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(ps).build(), (res, list) -> {
                if (res.getResponseCode() != BillingClient.BillingResponseCode.OK) { r.fail("play_error", res.getDebugMessage()); return; }
                JSONArray out = new JSONArray();
                for (ProductDetails d : list) {
                    ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                    if (o == null) continue;
                    synchronized (details) { details.put(d.getProductId(), d); }
                    try {
                        out.put(new JSONObject().put("id", d.getProductId()).put("price", o.getFormattedPrice())
                                .put("micros", o.getPriceAmountMicros()).put("currency", o.getPriceCurrencyCode()).put("title", d.getName()));
                    } catch (Exception ignored) { }
                }
                r.ok(out);
            });
        }, r);
    }

    @Override public void buy(Activity a, String id, String account, Bridge.Reply r) {
        ProductDetails d;
        synchronized (details) { d = details.get(id); }
        if (d == null) { r.fail("not_loaded", "Prices not loaded"); return; }
        if (!account.matches("[0-9a-f]{64}")) { r.fail("bad_account", "Sign in first"); return; }
        whenReady(() -> a.runOnUiThread(() -> {
            BillingFlowParams p = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build()))
                    .setObfuscatedAccountId(account)
                    .build();
            BillingResult res = client.launchBillingFlow(a, p);
            if (res.getResponseCode() == BillingClient.BillingResponseCode.OK) r.ok(true);
            else r.fail(res.getResponseCode() == BillingClient.BillingResponseCode.BILLING_UNAVAILABLE ? "unavailable" : "play_error", res.getDebugMessage());
        }), r);
    }

    /** Purchases Google still holds unconsumed (e.g. the app closed before the server confirmed): the page re-sends them. */
    @Override public void restore(Bridge.Reply r) {
        whenReady(() -> client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (res, list) -> {
            if (res.getResponseCode() != BillingClient.BillingResponseCode.OK) { r.fail("play_error", res.getDebugMessage()); return; }
            JSONArray out = new JSONArray();
            for (Purchase p : list) out.put(json(p));
            r.ok(out);
        }), r);
    }

    @Override
    public void onPurchasesUpdated(BillingResult res, List<Purchase> list) {
        int code = res.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && list != null) {
            for (Purchase p : list) bridge.emit("purchase", json(p).toString());
            return;
        }
        String err = code == BillingClient.BillingResponseCode.USER_CANCELED ? "cancelled"
                : code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED ? "already_owned" : "failed";
        bridge.emit("purchase", "{\"error\":\"" + err + "\"}");
    }

    private static JSONObject json(Purchase p) {
        JSONObject o = new JSONObject();
        try {
            o.put("id", p.getProducts().isEmpty() ? "" : p.getProducts().get(0));
            o.put("token", p.getPurchaseToken());
            o.put("state", p.getPurchaseState() == Purchase.PurchaseState.PURCHASED ? "purchased"
                    : p.getPurchaseState() == Purchase.PurchaseState.PENDING ? "pending" : "unknown");
        } catch (Exception ignored) { }
        return o;
    }
}
