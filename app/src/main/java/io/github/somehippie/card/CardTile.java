// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import android.annotation.SuppressLint;
import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/** The quick settings tile: swipe down from any screen, tap, and the last card you used is live. */
public final class CardTile extends TileService {
    @Override
    public void onStartListening() {
        Tile tile = getQsTile();
        if (tile == null) return;
        tile.setState(Tile.STATE_INACTIVE); // it opens something; it isn't a switch that stays on
        tile.updateTile();
    }

    @Override
    @SuppressLint("StartActivityAndCollapseDeprecated") // the older call is only for Android 13 and older
    @SuppressWarnings("deprecation")
    public void onClick() {
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE));
        } else {
            startActivityAndCollapse(open);
        }
    }
}
