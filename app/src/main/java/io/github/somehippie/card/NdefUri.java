// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import java.nio.charset.StandardCharsets;

/** Packs a web link the way NFC stickers do: one NDEF URI record, which every phone knows how to open. */
final class NdefUri {
    /** Common beginnings the standard shortens to one byte. */
    private static final String[] PREFIX = {"", "http://www.", "https://www.", "http://", "https://"};

    static byte[] message(String url) {
        int code = 0;
        for (int i = 1; i < PREFIX.length; i++) {
            if (url.startsWith(PREFIX[i]) && PREFIX[i].length() > PREFIX[code].length()) code = i;
        }
        byte[] rest = url.substring(PREFIX[code].length()).getBytes(StandardCharsets.UTF_8);
        int payload = 1 + rest.length;
        if (payload > 255) throw new IllegalArgumentException("Link too long for one short record");

        byte[] out = new byte[4 + payload];
        out[0] = (byte) 0xD1; // the only record in the message, short form, well-known type
        out[1] = 1;           // the type is one letter long
        out[2] = (byte) payload;
        out[3] = 'U';         // URI
        out[4] = (byte) code;
        System.arraycopy(rest, 0, out, 5, rest.length);
        return out;
    }

    private NdefUri() {}
}
