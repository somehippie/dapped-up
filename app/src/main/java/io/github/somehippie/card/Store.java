package io.github.somehippie.card;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * What the native side needs to know about the cards, kept in the app's private storage: each
 * card's id, tab name and link, which one is live, and your edits. The page owns the rest
 * (assets/ui/cards.js) and sends this summary every time it draws.
 */
final class Store {
    private static final String CARDS = "cards";
    private static final String ACTIVE = "active";
    private static final String EDITS = "edits";

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("cards", Context.MODE_PRIVATE);
    }

    /** [{"id": "links", "tab": "Linktree", "url": "https://..."}, ...] */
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

    static String activeUrl(Context c) {
        JSONObject card = card(c, active(c));
        return card == null ? null : card.optString("url", null);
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
