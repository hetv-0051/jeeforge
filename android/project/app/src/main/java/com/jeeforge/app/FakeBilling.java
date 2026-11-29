package com.jeeforge.app;

import android.app.Activity;
import android.app.Dialog;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * v8.1 TEST APK ONLY (debug builds): a pretend Google Play that behaves like Play Billing for licence testers, because
 * a side-loaded test APK cannot reach real Play Billing. Same calls and events as PlayBilling:
 *   products → localized prices · buy → bottom purchase sheet with Google's three TEST payment methods:
 *     "Test card, always approves"                → purchase event, state "purchased"
 *     "Test card, always declines"                → purchase event, error "failed"
 *     "Slow test card, approves after a few minutes" → state "pending" now, "purchased" after ~20 s (shortened)
 *   cancel / back → error "cancelled" · restore → purchases not yet confirmed (e.g. a slow card while the app closed).
 * Tokens are "sandbox_…": the SERVER accepts them only with PLAY_SANDBOX=on and only for tester accounts, then runs
 * exactly the real purchase rules (backend/lib/play.js). Prices are the website prices (display only).
 */
final class FakeBilling implements Billing {
    private static final Map<String, Long> PRICE = new HashMap<>();
    private static final Map<String, String> TITLE = new HashMap<>();
    static {
        put("plus_month", 9900, "JEEForge Plus · 30 days"); put("plus_pass", 69900, "JEEForge Plus · Exam pass 2027"); put("plus_pass_next", 119900, "JEEForge Plus · Exam pass 2028");
        put("pro_month", 19900, "JEEForge Pro · 30 days"); put("pro_pass", 119900, "JEEForge Pro · Exam pass 2027"); put("pro_pass_next", 199900, "JEEForge Pro · Exam pass 2028");
        put("parent_month", 4900, "Parent add-on · 30 days"); put("parent_pass", 29900, "Parent add-on · Exam pass 2027"); put("parent_pass_next", 49900, "Parent add-on · Exam pass 2028");
    }
    private static void put(String id, long paise, String title) { PRICE.put(id, paise); TITLE.put(id, title); }
    private static final long SLOW_MS = 20000;

    private final Bridge bridge;
    private final SharedPreferences pending;
    private final SecureRandom rnd = new SecureRandom();
    private final Handler main = new Handler(Looper.getMainLooper());

    FakeBilling(Activity a, Bridge bridge) {
        this.bridge = bridge;
        this.pending = a.getSharedPreferences("jf_fake_billing", 0);
    }

    private static String rupees(long paise) { return "₹" + String.format(Locale.ENGLISH, "%,d", paise / 100) + ".00"; }
    private int dp(Activity a, int v) { return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, a.getResources().getDisplayMetrics()); }

    @Override public void products(List<String> ids, Bridge.Reply r) {
        JSONArray out = new JSONArray();
        for (String id : ids) {
            Long p = PRICE.get(id); if (p == null) continue;
            try { out.put(new JSONObject().put("id", id).put("price", rupees(p)).put("micros", p * 10000L).put("currency", "INR").put("title", TITLE.get(id))); } catch (Exception ignored) { }
        }
        r.ok(out);
    }

    private void emit(JSONObject o) { bridge.emit("purchase", o.toString()); }
    private JSONObject purchase(String id, String token, String state) {
        JSONObject o = new JSONObject();
        try { o.put("id", id).put("token", token).put("state", state).put("test", true); } catch (Exception ignored) { }
        return o;
    }
    private JSONObject error(String code) { JSONObject o = new JSONObject(); try { o.put("error", code); } catch (Exception ignored) { } return o; }

    @Override public void buy(Activity a, String id, String account, Bridge.Reply r) {
        Long price = PRICE.get(id);
        if (price == null) { r.fail("not_loaded", "Prices not loaded"); return; }
        if (!account.matches("[0-9a-f]{64}")) { r.fail("bad_account", "Sign in first"); return; }
        r.ok(true);   // like launchBillingFlow: the result comes later as a "purchase" event
        a.runOnUiThread(() -> showSheet(a, id, price));
    }

    private void showSheet(Activity a, String id, long price) {
        final boolean[] done = { false };
        Dialog d = new Dialog(a);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout root = new LinearLayout(a); root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(a, 20), dp(a, 18), dp(a, 20), dp(a, 22));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(Color.WHITE); float rad = dp(a, 20); bg.setCornerRadii(new float[]{rad, rad, rad, rad, 0, 0, 0, 0}); root.setBackground(bg);

        TextView testTag = new TextView(a); testTag.setText("TEST BUILD · pretend Google Play · no money is charged");
        testTag.setTextColor(Color.parseColor("#B45309")); testTag.setTextSize(11); testTag.setTypeface(Typeface.DEFAULT_BOLD); testTag.setPadding(0, 0, 0, dp(a, 10));
        root.addView(testTag);

        LinearLayout head = new LinearLayout(a); head.setOrientation(LinearLayout.HORIZONTAL); head.setGravity(Gravity.CENTER_VERTICAL);
        ImageView icon = new ImageView(a); icon.setImageResource(R.mipmap.ic_launcher); head.addView(icon, new LinearLayout.LayoutParams(dp(a, 40), dp(a, 40)));
        LinearLayout ht = new LinearLayout(a); ht.setOrientation(LinearLayout.VERTICAL); ht.setPadding(dp(a, 12), 0, 0, 0);
        TextView t1 = new TextView(a); t1.setText(TITLE.get(id)); t1.setTextColor(Color.parseColor("#202124")); t1.setTextSize(16); t1.setTypeface(Typeface.DEFAULT_BOLD);
        TextView t2 = new TextView(a); t2.setText("JEEForge"); t2.setTextColor(Color.parseColor("#5F6368")); t2.setTextSize(13);
        ht.addView(t1); ht.addView(t2); head.addView(ht, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        TextView pr = new TextView(a); pr.setText(rupees(price)); pr.setTextColor(Color.parseColor("#202124")); pr.setTextSize(16); pr.setTypeface(Typeface.DEFAULT_BOLD);
        head.addView(pr); root.addView(head);

        TextView once = new TextView(a); once.setText("One-time payment"); once.setTextColor(Color.parseColor("#5F6368")); once.setTextSize(12); once.setPadding(dp(a, 52), dp(a, 2), 0, dp(a, 14));
        root.addView(once);

        TextView pm = new TextView(a); pm.setText("Payment method"); pm.setTextColor(Color.parseColor("#202124")); pm.setTextSize(13); pm.setTypeface(Typeface.DEFAULT_BOLD); pm.setPadding(0, dp(a, 4), 0, dp(a, 4));
        root.addView(pm);
        RadioGroup rg = new RadioGroup(a);
        String[] opts = { "Test card, always approves", "Test card, always declines", "Slow test card, approves after a few minutes" };
        for (int i = 0; i < opts.length; i++) { RadioButton rb = new RadioButton(a); rb.setId(100 + i); rb.setText(opts[i]); rb.setTextColor(Color.parseColor("#202124")); rb.setTextSize(14); rg.addView(rb); }
        rg.check(100); root.addView(rg);

        Button buy = new Button(a); buy.setText("Buy"); buy.setAllCaps(false); buy.setTextColor(Color.WHITE); buy.setTextSize(16);
        GradientDrawable bb = new GradientDrawable(); bb.setColor(Color.parseColor("#01875F")); bb.setCornerRadius(dp(a, 24)); buy.setBackground(bb);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(a, 48)); blp.topMargin = dp(a, 16);
        root.addView(buy, blp);
        TextView fine = new TextView(a); fine.setText("Test purchase only. In the Play Store version the real Google Play sheet appears here.");
        fine.setTextColor(Color.parseColor("#5F6368")); fine.setTextSize(11); fine.setGravity(Gravity.CENTER); fine.setPadding(0, dp(a, 10), 0, 0);
        root.addView(fine);

        buy.setOnClickListener((v) -> {
            done[0] = true; d.dismiss();
            int choice = rg.getCheckedRadioButtonId() - 100;
            if (choice == 1) { emit(error("failed")); return; }                       // declined, like Play's decline
            String token = newToken();
            if (choice == 2) {                                                         // slow card: pending, then purchased
                pending.edit().putString(token, id + "|" + (System.currentTimeMillis() + SLOW_MS)).apply();
                emit(purchase(id, token, "pending"));
                main.postDelayed(() -> { if (pending.contains(token)) { pending.edit().remove(token).apply(); emit(purchase(id, token, "purchased")); } }, SLOW_MS);
                return;
            }
            emit(purchase(id, token, "purchased"));
        });
        d.setOnCancelListener((x) -> { if (!done[0]) emit(error("cancelled")); });
        d.setContentView(root);
        Window w = d.getWindow();
        if (w != null) {
            w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            w.setGravity(Gravity.BOTTOM); w.setBackgroundDrawableResource(android.R.color.transparent);
            w.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND); w.setDimAmount(0.45f);
        }
        d.show();
    }

    private String newToken() { byte[] b = new byte[24]; rnd.nextBytes(b); return "sandbox_" + Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING); }

    /** Like queryPurchasesAsync: slow-card purchases that are approved by now but were not yet reported. */
    @Override public void restore(Bridge.Reply r) {
        JSONArray out = new JSONArray(); long now = System.currentTimeMillis();
        SharedPreferences.Editor e = pending.edit();
        for (Map.Entry<String, ?> en : pending.getAll().entrySet()) {
            String[] v = String.valueOf(en.getValue()).split("\\|");
            if (v.length == 2 && now >= Long.parseLong(v[1])) { out.put(purchase(v[0], en.getKey(), "purchased")); e.remove(en.getKey()); }
            else if (v.length == 2) out.put(purchase(v[0], en.getKey(), "pending"));
        }
        e.apply();
        r.ok(out);
    }

    @Override public void close() { main.removeCallbacksAndMessages(null); }
}
