package com.jeeforge.app;

import android.app.Activity;

import java.util.List;

/** v8.1: what the page can ask of billing. Release: PlayBilling (Google Play). Test APK (debug): FakeBilling. */
interface Billing {
    void products(List<String> ids, Bridge.Reply r);
    void buy(Activity a, String id, String account, Bridge.Reply r);
    /** oldToken: the purchase token of the monthly subscription being replaced (Plus → Pro, class change), or "". */
    default void buy(Activity a, String id, String account, String oldToken, Bridge.Reply r) { buy(a, id, account, r); }
    void restore(Bridge.Reply r);
    void close();
}
