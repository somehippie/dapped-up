// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the native side needs to know about the cards, kept in the app's private storage: each
 * card's id, tab name, link and picture, which one is live, and your edits. The page owns the
 * rest (assets/ui/cards/cards.js) and sends this summary every time it draws. Only cards with a
 * link are in it, so a blank one can't answer a tap.
 */
final class Store {
    private static final String CARDS = "cards";
    private static final String ACTIVE = "active";
    private static final String EDITS = "edits";

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("cards", Context.MODE_PRIVATE);
    }

    /** [{"id": "work", "tab": "Work", "url": "https://...", "tap": "https://...", "picture": "img/work.webp"}, ...] */
    static JSONArray cards(Context c) {
        try {
            return new JSONArray(prefs(c).getString(CARDS, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    static void setCards(Context c, String json) {
        prefs(c).edit().putString(CARDS, json).apply();
    }

    static String active(Context c) {
        return prefs(c).getString(ACTIVE, null);
    }

    static void setActive(Context c, String id) {
        prefs(c).edit().putString(ACTIVE, id).apply();
    }

    /** What a tap hands over: the live card's link, or nothing if there isn't one yet. */
    static String activeLink(Context c) {
        JSONObject card = card(c, active(c));
        return card == null ? null : card.optString("tap", card.optString("url", null));
    }

    static JSONObject card(Context c, String id) {
        JSONArray all = cards(c);
        for (int i = 0; i < all.length(); i++) {
            JSONObject card = all.optJSONObject(i);
            if (card != null && card.optString("id").equals(id)) return card;
        }
        return null;
    }

    static String edits(Context c) {
        return prefs(c).getString(EDITS, "{}");
    }

    static void setEdits(Context c, String json) {
        prefs(c).edit().putString(EDITS, json).apply();
    }

    private Store() {}
}
