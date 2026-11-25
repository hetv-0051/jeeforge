package com.jeeforge.app;



public class DelegationService extends
        com.google.androidbrowserhelper.trusted.DelegationService {
    @Override
    public void onCreate() {
        super.onCreate();
        // v7.9: lets the website ask for the Android 13+ notification permission (daily study reminders).
        registerExtraCommandHandler(new com.google.androidbrowserhelper.trusted.NotificationDelegationExtraCommandHandler());
    }
}

