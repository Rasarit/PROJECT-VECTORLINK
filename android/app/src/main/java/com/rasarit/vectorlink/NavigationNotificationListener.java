package com.rasarit.vectorlink;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import java.util.Collections;
import java.util.Set;

public class NavigationNotificationListener extends NotificationListenerService {
    private static final int MAX_NOTIFICATION_TEXT_LENGTH = 600;

    @Override
    public void onNotificationPosted(StatusBarNotification statusBarNotification) {
        if (statusBarNotification == null) {
            return;
        }

        String packageName = statusBarNotification.getPackageName();
        SharedPreferences preferences = getSharedPreferences(
            NavigationNotificationsPlugin.PREFERENCES_NAME,
            Context.MODE_PRIVATE
        );
        Set<String> allowedPackages = preferences.getStringSet(
            NavigationNotificationsPlugin.ALLOWED_PACKAGES_KEY,
            Collections.emptySet()
        );
        if (allowedPackages == null || !allowedPackages.contains(packageName)) {
            return;
        }

        Notification notification = statusBarNotification.getNotification();
        Bundle extras = notification == null ? null : notification.extras;
        if (extras == null) {
            return;
        }

        String title = valueOf(extras.getCharSequence(Notification.EXTRA_TITLE));
        StringBuilder text = new StringBuilder();
        append(text, extras.getCharSequence(Notification.EXTRA_TEXT));
        append(text, extras.getCharSequence(Notification.EXTRA_BIG_TEXT));

        CharSequence[] lines = extras.getCharSequenceArray(Notification.EXTRA_TEXT_LINES);
        if (lines != null) {
            for (CharSequence line : lines) {
                append(text, line);
            }
        }

        String notificationText = text.toString();
        if (notificationText.isEmpty() && title.isEmpty()) {
            return;
        }

        if (notificationText.length() > MAX_NOTIFICATION_TEXT_LENGTH) {
            notificationText = notificationText.substring(0, MAX_NOTIFICATION_TEXT_LENGTH);
        }

        Intent intent = new Intent(NavigationNotificationsPlugin.ACTION_NOTIFICATION);
        intent.setPackage(getPackageName());
        intent.putExtra("packageName", packageName);
        intent.putExtra("title", title);
        intent.putExtra("text", notificationText);
        intent.putExtra("timestamp", statusBarNotification.getPostTime());
        sendBroadcast(intent);
    }

    private static String valueOf(CharSequence value) {
        return value == null ? "" : value.toString().trim();
    }

    private static void append(StringBuilder builder, CharSequence value) {
        String text = valueOf(value);
        if (text.isEmpty() || builder.toString().contains(text)) {
            return;
        }
        if (builder.length() > 0) {
            builder.append('\n');
        }
        builder.append(text);
    }
}
