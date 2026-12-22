// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import android.nfc.cardemulation.HostApduService;
import android.os.Bundle;

/** Android hands this service whatever a phone or reader asks of us while they touch. */
public final class CardService extends HostApduService {
    /** Set by MainActivity while it's on screen. Otherwise every reader is told there's nothing here. */
    static volatile Type4Tag.Listener onScreen;

    private Type4Tag tag;

    @Override
    public byte[] processCommandApdu(byte[] apdu, Bundle extras) {
        Type4Tag.Listener listener = onScreen;
        if (listener == null) return Type4Tag.NOT_FOUND;
        if (tag == null) { // a new touch: share whichever card is live right now
            String url = Store.activeLink(this);
            if (url == null) return Type4Tag.NOT_FOUND;
            tag = new Type4Tag(NdefUri.message(url), listener);
        }
        return tag.answer(apdu);
    }

    @Override
    public void onDeactivated(int reason) {
        tag = null;
    }
}
