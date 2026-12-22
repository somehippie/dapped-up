package android.content.pm;

import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;

public final class ShortcutInfo {
    ShortcutInfo() {}

    public static class Builder {
        public Builder(Context context, String id) { throw new RuntimeException("Stub!"); }
        public Builder setIcon(Icon icon) { throw new RuntimeException("Stub!"); }
        public Builder setShortLabel(CharSequence label) { throw new RuntimeException("Stub!"); }
        public Builder setLongLabel(CharSequence label) { throw new RuntimeException("Stub!"); }
        public Builder setIntent(Intent intent) { throw new RuntimeException("Stub!"); }
        public Builder setRank(int rank) { throw new RuntimeException("Stub!"); }
        public ShortcutInfo build() { throw new RuntimeException("Stub!"); }
    }
}
