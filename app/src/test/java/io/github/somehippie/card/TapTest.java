// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** Plays the other phone: sends what readers send and checks they'd end up with the right link. */
public class TapTest {
    private static final String[] LINKS = {
        "https://linktr.ee/pbjelly",
        "https://somehippie.github.io/small-tech-llc/",
        "https://somehippie.github.io/paolo-bonaccorsi-re/",
    };

    private int reads;

    private Type4Tag tag(String url) {
        reads = 0;
        return new Type4Tag(NdefUri.message(url), new Type4Tag.Listener() {
            @Override public void onRead() {
                reads++;
            }
        });
    }

    // ---- a reader, written from the NFC Forum's description rather than from our tag ----

    /** Reads a tag the way phones do and returns the link, taking `chunk` bytes at a time at most. */
    private static String readLink(Type4Tag tag, int chunk, boolean lengthFirst) {
        ok(tag.answer(hex("00A4040007D276000085010100")));
        ok(tag.answer(hex("00A4000C02E103")));
        byte[] cc = ok(tag.answer(hex("00B000000F")));
        assertEquals("description length", 15, u16(cc, 0));
        assertEquals("version 2.x", 2, cc[2] >> 4);
        int mostPerRead = u16(cc, 3);
        assertTrue(mostPerRead >= 15);
        assertEquals("message file description", 0x0406, u16(cc, 7));
        int fileId = u16(cc, 9);
        int fileSize = u16(cc, 11);
        assertEquals("open to read", 0, cc[13]);

        ok(tag.answer(new byte[] {0, (byte) 0xA4, 0, 0x0C, 2, (byte) (fileId >> 8), (byte) fileId}));
        int step = Math.min(chunk, mostPerRead);
        ByteArrayOutputStream got = new ByteArrayOutputStream();
        int length;
        if (lengthFirst) {
            length = u16(ok(tag.answer(hex("00B0000002"))), 0);
        } else {
            byte[] first = ok(tag.answer(new byte[] {0, (byte) 0xB0, 0, 0, (byte) step}));
            length = u16(first, 0);
            got.write(first, 2, Math.min(length, first.length - 2));
        }
        assertEquals("sizes agree", fileSize, length + 2);
        while (got.size() < length) {
            int offset = 2 + got.size();
            int n = Math.min(step, length - got.size());
            byte[] part = ok(tag.answer(new byte[] {0, (byte) 0xB0, (byte) (offset >> 8), (byte) offset, (byte) n}));
            assertEquals("full chunk", n, part.length);
            got.write(part, 0, part.length);
        }
        return decode(got.toByteArray());
    }

    private static String decode(byte[] m) {
        assertEquals("one short well-known record", 0xD1, m[0] & 0xFF);
        assertEquals(1, m[1]);
        assertEquals("nothing after the record", m.length, 4 + (m[2] & 0xFF));
        assertEquals("a link", 'U', m[3]);
        String[] prefix = {"", "http://www.", "https://www.", "http://", "https://"};
        return prefix[m[4]] + new String(m, 5, m.length - 5, StandardCharsets.UTF_8);
    }

    // ---- the tests ----

    @Test public void everyCardReadsBackExactlyInAnyChunkSize() {
        for (String url : LINKS) {
            for (int chunk : new int[] {1, 7, 15, 16, 32, 54, 59, 255}) {
                assertEquals(url, readLink(tag(url), chunk, true));
                assertEquals("told once, chunk " + chunk, 1, reads);
                if (chunk > 2) assertEquals(url, readLink(tag(url), chunk, false));
            }
        }
    }

    @Test public void aTouchIsShort() {
        // Android's guidance is to stay well under 1 KB so the phones needn't be held together long.
        for (String url : LINKS) assertTrue(NdefUri.message(url).length < 64);
    }

    @Test public void longestLinkWeAcceptStillWorks() {
        StringBuilder url = new StringBuilder("https://example.com/");
        while (url.length() < 200) url.append('a');
        assertEquals(url.toString(), readLink(tag(url.toString()), 59, true));
        assertEquals(1, reads);
    }

    @Test public void sharedOnlyAfterTheLastByte() {
        Type4Tag t = tag(LINKS[1]);
        t.answer(hex("00A4040007D276000085010100"));
        t.answer(hex("00A4000C02E103"));
        t.answer(hex("00B000000F"));
        t.answer(hex("00A4000C02E104"));
        t.answer(hex("00B0000002"));
        t.answer(hex("00B0000210"));
        assertEquals("phones pulled apart half way", 0, reads);
        t.answer(hex("00B00012FF"));
        assertEquals(1, reads);
    }

    @Test public void heldInPlaceCountsOnce() {
        Type4Tag t = tag(LINKS[0]);
        for (int i = 0; i < 5; i++) assertEquals(LINKS[0], readLink(t, 59, true));
        assertEquals(1, reads);
    }

    @Test public void readersThatAskDifferently() {
        // Some leave off the final length byte, use P2 = 00, or use the longer form of the command.
        Type4Tag t = tag(LINKS[0]);
        ok(t.answer(hex("00A4040007D2760000850101")));
        ok(t.answer(hex("00A4000002E104")));
        assertEquals(LINKS[0], decode(tail(ok(t.answer(hex("00B00000"))))));
        assertEquals(LINKS[0], decode(tail(ok(t.answer(hex("00B0000000"))))));
        assertEquals(LINKS[0], decode(tail(ok(t.answer(hex("00B00000000100"))))));
    }

    @Test public void politeRefusals() {
        Type4Tag t = tag(LINKS[0]);
        is(Type4Tag.NOT_FOUND, t.answer(hex("00A404000E325041592E5359532E444446303100"))); // a payment terminal
        is(Type4Tag.NO_FILE_SELECTED, t.answer(hex("00B000000F")));
        is(Type4Tag.NOT_FOUND, t.answer(hex("00A4000C02E103")));                           // file before application
        ok(t.answer(hex("00A4040007D276000085010100")));
        is(Type4Tag.NOT_FOUND, t.answer(hex("00A4000C02E1FF")));
        ok(t.answer(hex("00A4000C02E104")));
        is(Type4Tag.BAD_OFFSET, t.answer(hex("00B07FFF10")));
        is(Type4Tag.BAD_INSTRUCTION, t.answer(hex("00D600000100")));                       // trying to write
        is(Type4Tag.BAD_CLASS, t.answer(hex("90600000")));
        is(Type4Tag.WRONG_LENGTH, t.answer(new byte[] {0}));
        is(Type4Tag.WRONG_LENGTH, t.answer(null));
        is(Type4Tag.WRONG_LENGTH, t.answer(hex("00A40400FFD276")));                        // says 255 bytes, sends 2
        assertEquals(0, reads);
    }

    @Test public void prefixesAndPlainText() {
        assertArrayEquals(hex("D1010B5504") , java.util.Arrays.copyOf(NdefUri.message("https://a.io/12345"), 5));
        assertEquals("https://www.a.io/", decode(NdefUri.message("https://www.a.io/")));
        assertEquals("http://a.io/", decode(NdefUri.message("http://a.io/")));
        assertEquals("tel:5105550123", decode(NdefUri.message("tel:5105550123")));
    }

    // ---- helpers ----

    private static byte[] tail(byte[] file) {
        return java.util.Arrays.copyOfRange(file, 2, file.length);
    }

    private static byte[] ok(byte[] response) {
        int n = response.length;
        assertEquals("status", 0x9000, u16(response, n - 2));
        return java.util.Arrays.copyOf(response, n - 2);
    }

    private static void is(byte[] expected, byte[] actual) {
        assertArrayEquals(expected, actual);
    }

    private static int u16(byte[] b, int at) {
        return (b[at] & 0xFF) << 8 | b[at + 1] & 0xFF;
    }

    private static byte[] hex(String s) {
        byte[] out = new byte[s.length() / 2];
        for (int i = 0; i < out.length; i++) out[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        return out;
    }
}
