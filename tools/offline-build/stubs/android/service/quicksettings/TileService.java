package android.service.quicksettings;

import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.IBinder;

public class TileService extends Service {
    public void onStartListening() { throw new RuntimeException("Stub!"); }
    public void onClick() { throw new RuntimeException("Stub!"); }
    public final Tile getQsTile() { throw new RuntimeException("Stub!"); }
    public final void startActivityAndCollapse(Intent intent) { throw new RuntimeException("Stub!"); }
    public final void startActivityAndCollapse(PendingIntent intent) { throw new RuntimeException("Stub!"); }
    @Override public IBinder onBind(Intent intent) { throw new RuntimeException("Stub!"); }
}
