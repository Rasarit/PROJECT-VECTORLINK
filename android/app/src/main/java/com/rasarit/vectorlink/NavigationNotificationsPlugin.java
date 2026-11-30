package com.rasarit.vectorlink;

import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import java.util.HashSet;
import java.util.Set;

@CapacitorPlugin(name = "NavigationNotifications")
public class NavigationNotificationsPlugin extends Plugin {
    static final String ACTION_NOTIFICATION = "com.rasarit.vectorlink.NAVIGATION_NOTIFICATION";
    static final String PREFERENCES_NAME = "navigation_notifications";
    static final String ALLOWED_PACKAGES_KEY = "allowed_packages";

    private BroadcastReceiver notificationReceiver;

    @Override
    public void load() {
        notificationReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                JSObject event = new JSObject();
                event.put("packageName", intent.getStringExtra("packageName"));
                event.put("title", intent.getStringExtra("title"));
                event.put("text", intent.getStringExtra("text"));
                event.put("timestamp", intent.getLongExtra("timestamp", 0));
                notifyListeners("navigationNotification", event);
            }
        };

        IntentFilter filter = new IntentFilter(ACTION_NOTIFICATION);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(notificationReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(notificationReceiver, filter);
        }
    }

    @PluginMethod
    public void hasAccess(PluginCall call) {
        String enabledListeners = Settings.Secure.getString(
            getContext().getContentResolver(),
            "enabled_notification_listeners"
        );
        String serviceName = new ComponentName(
            getContext(),
            NavigationNotificationListener.class
        ).flattenToString();
        boolean enabled = false;

        if (!TextUtils.isEmpty(enabledListeners)) {
            for (String component : enabledListeners.split(":")) {
                if (serviceName.equals(component)) {
                    enabled = true;
                    break;
                }
            }
        }

        JSObject result = new JSObject();
        result.put("enabled", enabled);
        call.resolve(result);
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        getActivity().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void setAllowedPackages(PluginCall call) {
        JSArray packages = call.getArray("packages");
        if (packages == null) {
            call.reject("A list of package names is required.");
            return;
        }

        Set<String> allowedPackages = new HashSet<>();
        try {
            for (int i = 0; i < packages.length(); i++) {
                String packageName = packages.getString(i);
                if (!TextUtils.isEmpty(packageName)) {
                    allowedPackages.add(packageName);
                }
            }
        } catch (JSONException exception) {
            call.reject("Package names must be strings.", exception);
            return;
        }

        getContext()
            .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
            .edit()
            .putStringSet(ALLOWED_PACKAGES_KEY, allowedPackages)
            .apply();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (notificationReceiver != null) {
            getContext().unregisterReceiver(notificationReceiver);
            notificationReceiver = null;
        }
        super.handleOnDestroy();
    }
}
