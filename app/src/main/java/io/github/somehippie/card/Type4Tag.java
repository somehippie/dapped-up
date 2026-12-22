// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import java.util.Arrays;

/**
 * A read-only NFC Forum Type 4 tag, version 2.0, holding one message. To the other phone this is
 * an ordinary NFC sticker: it picks the NDEF application, reads a 15-byte description of the tag,
 * then reads the message. Plain Java, so the whole conversation can be tested without a phone.
 */
final class Type4Tag {
    interface Listener {
        /** The other phone has read the message through to its last byte. Called once per tag. */
        void onRead();
    }

    static final byte[] OK = {(byte) 0x90, 0x00};
    static final byte[] WRONG_LENGTH = {0x67, 0x00};
    static final byte[] NO_FILE_SELECTED = {0x69, (byte) 0x86};
    static final byte[] NOT_FOUND = {0x6A, (byte) 0x82};
    static final byte[] BAD_OFFSET = {0x6B, 0x00};
    static final byte[] BAD_INSTRUCTION = {0x6D, 0x00};
    static final byte[] BAD_CLASS = {0x6E, 0x00};

    private static final byte[] NDEF_APP = {(byte) 0xD2, 0x76, 0x00, 0x00, (byte) 0x85, 0x01, 0x01};
    private static final int DESCRIPTION_FILE = 0xE103;
    private static final int MESSAGE_FILE = 0xE104;
    private static final int SELECT = 0xA4;
    private static final int READ = 0xB0;

    private final byte[] description;
    private final byte[] messageFile;
    private final Listener listener;
    private boolean appSelected;
    private byte[] file;
    private boolean told;

    Type4Tag(byte[] message, Listener listener) {
        this.listener = listener;
        messageFile = new byte[2 + message.length];
        messageFile[0] = (byte) (message.length >> 8);
        messageFile[1] = (byte) message.length;
        System.arraycopy(message, 0, messageFile, 2, message.length);
        description = new byte[] {
            0x00, 0x0F,             // this file is 15 bytes long
            0x20,                   // version 2.0
            0x00, 0x3B,             // read up to 59 bytes at a time
            0x00, 0x34,             // write up to 52 bytes at a time (unused)
            0x04, 0x06,             // what follows describes the message file
            (byte) (MESSAGE_FILE >> 8), (byte) MESSAGE_FILE,
            (byte) (messageFile.length >> 8), (byte) messageFile.length,
            0x00,                   // anyone may read
            (byte) 0xFF             // nobody may write
        };
    }

    byte[] answer(byte[] apdu) {
        if (apdu == null || apdu.length < 4) return WRONG_LENGTH;
        if (apdu[0] != 0x00) return BAD_CLASS;
        switch (apdu[1] & 0xFF) {
            case SELECT: return select(apdu);
            case READ: return read(apdu);
            default: return BAD_INSTRUCTION;
        }
    }

    private byte[] select(byte[] apdu) {
        int length = apdu.length > 4 ? apdu[4] & 0xFF : 0;
        if (length == 0 || apdu.length < 5 + length) return WRONG_LENGTH;
        byte[] name = Arrays.copyOfRange(apdu, 5, 5 + length);

        if (apdu[2] == 0x04) { // by application name
            file = null;
            appSelected = Arrays.equals(name, NDEF_APP);
            return appSelected ? OK : NOT_FOUND;
        }
        if (apdu[2] == 0x00 && appSelected && length == 2) { // by file number
            int id = (name[0] & 0xFF) << 8 | name[1] & 0xFF;
            if (id == DESCRIPTION_FILE) file = description;
            else if (id == MESSAGE_FILE) file = messageFile;
            else return NOT_FOUND;
            return OK;
        }
        return NOT_FOUND;
    }

    private byte[] read(byte[] apdu) {
        if (file == null) return NO_FILE_SELECTED;
        int offset = (apdu[2] & 0xFF) << 8 | apdu[3] & 0xFF;
        if (offset > file.length) return BAD_OFFSET;

        int wanted = 256;
        if (apdu.length == 5 && apdu[4] != 0) wanted = apdu[4] & 0xFF;
        else if (apdu.length >= 7 && apdu[4] == 0) { // extended length
            int n = (apdu[5] & 0xFF) << 8 | apdu[6] & 0xFF;
            if (n != 0) wanted = n;
        }
        int end = Math.min(offset + Math.min(wanted, 256), file.length);
        byte[] out = Arrays.copyOfRange(file, offset, end + 2);
        out[out.length - 2] = OK[0];
        out[out.length - 1] = OK[1];

        if (file == messageFile && end == file.length && end > offset && !told) {
            told = true;
            if (listener != null) listener.onRead();
        }
        return out;
    }
}
