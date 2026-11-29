package com.jeeforge.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/** Home-screen widget: streak + today's 10 (the same set for everyone each IST day). Tap → today's 10. */
public class TodayWidget extends AppWidgetProvider {
    private static final String PREFS = "jf_widget";

    private static String istDay() {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        return f.format(new Date());
    }

    static void save(Context c, int streak, int done, int total, boolean signedIn) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .putInt("streak", Math.max(0, streak)).putInt("done", Math.max(0, done)).putInt("total", total > 0 ? total : 10)
                .putBoolean("signedIn", signedIn).putString("day", istDay()).apply();
        update(c);
    }

    static int streak(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("streak", 0); }

    static void update(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, TodayWidget.class));
        if (ids == null || ids.length == 0) return;
        RemoteViews v = views(c);
        for (int id : ids) m.updateAppWidget(id, v);
    }

    static RemoteViews views(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean today = istDay().equals(p.getString("day", ""));
        int total = p.getInt("total", 10), done = today ? Math.min(p.getInt("done", 0), total) : 0, streak = p.getInt("streak", 0);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        v.setTextViewText(R.id.w_title, !p.getBoolean("signedIn", false) ? "Open JEEForge" : done >= total ? "Today's 10 done ✓" : done > 0 ? "Continue today's 10" : "Start today's 10");
        v.setTextViewText(R.id.w_streak, "🔥 " + streak);
        v.setTextViewText(R.id.w_sub, done >= total ? "Come back tomorrow for a new set" : done + " of " + total + " done · same set for everyone today");
        v.setProgressBar(R.id.w_bar, total, done, false);
        Intent open = new Intent(c, MainActivity.class).putExtra("go", "today10").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(c, 3, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        return v;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = views(c);
        for (int id : ids) m.updateAppWidget(id, v);
    }
}
