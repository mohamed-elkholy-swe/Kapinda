package us.kapinda.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.location.LocationManager;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.location.LocationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LocationSettings")
public class LocationSettingsPlugin extends Plugin {
    @PluginMethod
    public void isEnabled(PluginCall call) {
        LocationManager manager = getContext().getSystemService(LocationManager.class);
        JSObject result = new JSObject();
        result.put("enabled", manager != null && LocationManagerCompat.isLocationEnabled(manager));
        call.resolve(result);
    }

    @PluginMethod
    public void open(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
        if (Boolean.TRUE.equals(call.getBoolean("appPermissions"))) {
            Uri app = Uri.fromParts("package", getContext().getPackageName(), null);
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app);
        }
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException exception) {
            call.reject("Location settings are unavailable on this device.");
        }
    }
}
