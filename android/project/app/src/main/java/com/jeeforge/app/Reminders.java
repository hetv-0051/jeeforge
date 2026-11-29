package com.jeeforge.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/**
 * Daily study reminder, all on the phone (no server, works offline): one notification at the chosen time, only on
 * days with no practice (the page reports practice with "practised"). Inexact alarm (±10 min) — needs no special
 * permission. Re-armed after every reminder, app start and phone restart.
 */
final class Reminders {
    static final String PREFS = "jf_reminder";
    static final String CHANNEL = "daily";
    private Reminders() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static JSONObject state(Context c) {
        SharedPreferences p = prefs(c);
        JSONObject o = new JSONObject();
        try { o.put("on", p.getBoolean("on", false)).put("time", p.getString("time", "19:00")); } catch (Exception ignored) { }
        return o;
    }

    static void set(Context c, String hhmm) {
        prefs(c).edit().putBoolean("on", true).putString("time", hhmm).apply();
        schedule(c);
    }

    static void off(Context c) {
        prefs(c).edit().putBoolean("on", false).apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pending(c));
    }

    static void markPractised(Context c, String day) {
        if (day.matches("\\d{4}-\\d{2}-\\d{2}")) prefs(c).edit().putString("lastDay", day).apply();
    }

    static String today() { return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()); }

    static boolean practisedToday(Context c) { return today().equals(prefs(c).getString("lastDay", "")); }

    static boolean notificationsAllowed(Context c) { return NotificationManagerCompat.from(c).areNotificationsEnabled(); }

    private static PendingIntent pending(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, ReminderReceiver.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void schedule(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return;
        String[] hm = p.getString("time", "19:00").split(":");
        Calendar next = Calendar.getInstance();
        next.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
        next.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (next.getTimeInMillis() <= System.currentTimeMillis() + 60000) next.add(Calendar.DAY_OF_YEAR, 1);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.setWindow(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), 10 * 60 * 1000L, pending(c));
    }

    /** Shown by ReminderReceiver. Tapping opens today's 10. */
    static void show(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            NotificationChannel ch = new NotificationChannel(CHANNEL, c.getString(R.string.channel_daily), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(c.getString(R.string.channel_daily_desc));
            if (nm != null) nm.createNotificationChannel(ch);
        }
        if (!notificationsAllowed(c)) return;
        int streak = TodayWidget.streak(c);
        String text = streak > 1 ? "🔥 " + streak + "-day streak. Today's 10 questions are ready — keep it going."
                : "Today's 10 questions are ready. Ten minutes, one step closer.";
        Intent open = new Intent(c, MainActivity.class).putExtra("go", "today10").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_jf)
                .setColor(c.getColor(R.color.brand))
                .setContentTitle("JEEForge")
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi);
        try { NotificationManagerCompat.from(c).notify(7, b.build()); } catch (SecurityException ignored) { }
    }
}
