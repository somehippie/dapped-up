package io.github.somehippie.card;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Hold down the app icon to open straight to one card. Each can also be dragged out as its own icon. */
final class Shortcuts {
    static void publish(Context c) {
        ShortcutManager manager = c.getSystemService(ShortcutManager.class);
        if (manager == null) return;
        List<ShortcutInfo> list = new ArrayList<>();
        JSONArray cards = Store.cards(c);
        for (int i = 0; i < cards.length(); i++) {
            JSONObject card = cards.optJSONObject(i);
            if (card == null) continue;
            String id = card.optString("id");
            String label = card.optString("tab", id);
            Intent open = new Intent(Intent.ACTION_VIEW, null, c, MainActivity.class).putExtra(MainActivity.CARD, id);
            list.add(new ShortcutInfo.Builder(c, id)
                    .setShortLabel(label)
                    .setLongLabel(label)
                    .setIcon(Icon.createWithResource(c, icon(id)))
                    .setIntent(open)
                    .setRank(i)
                    .build());
        }
        try {
            manager.setDynamicShortcuts(list);
        } catch (IllegalArgumentException | IllegalStateException e) {
            // Some launchers allow fewer than three, or none. The tabs in the app still work.
        }
    }

    private static int icon(String id) {
        switch (id) {
            case "links": return R.drawable.shortcut_orb;
            case "tech": return R.drawable.shortcut_wave;
            case "homes": return R.drawable.shortcut_hills;
            default: return R.mipmap.ic_launcher;
        }
    }

    private Shortcuts() {}
}
