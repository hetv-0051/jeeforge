package com.jeeforge.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** The daily alarm: remind only if today has no practice yet, then arm tomorrow's alarm. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        if (Reminders.prefs(c).getBoolean("on", false) && !Reminders.practisedToday(c)) Reminders.show(c);
        Reminders.schedule(c);
    }
}
