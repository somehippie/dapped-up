// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.drawable.Icon;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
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
                    .setIcon(icon(c, card.optString("picture")))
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

    /** The card's own picture, or the app's icon when there isn't one Android can read (an SVG, say). */
    private static Icon icon(Context c, String picture) {
        int size = Math.round(108 * c.getResources().getDisplayMetrics().density);
        Bitmap art = read(c, "ui/cards/" + picture, size);
        if (art == null) return Icon.createWithResource(c, R.mipmap.ic_launcher);
        int w = art.getWidth(), h = art.getHeight(), side = Math.min(w, h), edge = size / 6;
        Rect square = new Rect((w - side) / 2, (h - side) / 2, (w + side) / 2, (h + side) / 2);
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint smooth = new Paint(Paint.FILTER_BITMAP_FLAG);
        // Launchers cut their shape from the middle two thirds. The rest only shows while an icon moves.
        canvas.drawBitmap(art, square, new Rect(0, 0, size, size), smooth);
        canvas.drawBitmap(art, square, new Rect(edge, edge, size - edge, size - edge), smooth);
        return Icon.createWithAdaptiveBitmap(out);
    }

    /** Reads a picture no bigger than it needs to be, so somebody's 12 megapixel photo is fine too. */
    private static Bitmap read(Context c, String asset, int enough) {
        BitmapFactory.Options how = new BitmapFactory.Options();
        how.inJustDecodeBounds = true;
        try (InputStream in = c.getAssets().open(asset)) {
            BitmapFactory.decodeStream(in, null, how);
        } catch (IOException e) {
            return null;
        }
        how.inJustDecodeBounds = false;
        how.inSampleSize = Math.max(1, Math.min(how.outWidth, how.outHeight) / enough);
        try (InputStream in = c.getAssets().open(asset)) {
            return BitmapFactory.decodeStream(in, null, how);
        } catch (IOException e) {
            return null;
        }
    }

    private Shortcuts() {}
}
