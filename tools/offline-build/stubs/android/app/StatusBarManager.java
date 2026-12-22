package android.app;

import android.content.ComponentName;
import android.graphics.drawable.Icon;

import java.util.concurrent.Executor;
import java.util.function.Consumer;

public class StatusBarManager {
    public static final int TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED = 1;
    StatusBarManager() {}
    public void requestAddTileService(ComponentName tile, CharSequence label, Icon icon, Executor executor, Consumer<Integer> callback) { throw new RuntimeException("Stub!"); }
}
