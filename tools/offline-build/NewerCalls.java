// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassVisitor;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.MethodVisitor;
import org.objectweb.asm.Opcodes;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Map;
import java.util.jar.JarEntry;
import java.util.jar.JarFile;
import java.util.jar.JarOutputStream;

/**
 * Ubuntu packages Android 6's compile library and nothing newer. This copies that library and adds
 * the handful of later calls Dapped Up makes, as empty declarations, so javac can check our code
 * against them. Every signature was read from Android 15's source. Nothing here ends up in the
 * app: at run time the phone's own Android supplies the real thing, behind SDK_INT checks.
 *
 * Usage: java NewerCalls android-23.jar out.jar
 */
public final class NewerCalls implements Opcodes {
    private static final Map<String, String[]> ADD = new HashMap<>();
    static {
        ADD.put("android/app/Activity", new String[] {"getOnBackInvokedDispatcher()Landroid/window/OnBackInvokedDispatcher;"});
        ADD.put("android/content/Context", new String[] {"getMainExecutor()Ljava/util/concurrent/Executor;"});
        ADD.put("android/graphics/drawable/Icon", new String[] {"static createWithAdaptiveBitmap(Landroid/graphics/Bitmap;)Landroid/graphics/drawable/Icon;"});
        ADD.put("android/nfc/NfcAdapter", new String[] {
            "setDiscoveryTechnology(Landroid/app/Activity;II)V", "resetDiscoveryTechnology(Landroid/app/Activity;)V",
            "FLAG_READER_DISABLE=0", "FLAG_LISTEN_KEEP=-2147483648"});
        ADD.put("android/os/Vibrator", new String[] {"vibrate(Landroid/os/VibrationEffect;)V"});
        ADD.put("android/view/View", new String[] {"setImportantForAutofill(I)V", "IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS=8"});
        ADD.put("android/view/HapticFeedbackConstants", new String[] {"REJECT=17"});
        ADD.put("android/view/WindowInsets", new String[] {"getInsets(I)Landroid/graphics/Insets;", "CONSUMED:Landroid/view/WindowInsets;", "inner:Type"});
    }

    public static void main(String[] args) throws Exception {
        try (JarFile in = new JarFile(args[0]); JarOutputStream out = new JarOutputStream(new java.io.FileOutputStream(args[1]))) {
            for (Enumeration<JarEntry> e = in.entries(); e.hasMoreElements(); ) {
                JarEntry entry = e.nextElement();
                if (!entry.getName().endsWith(".class")) continue;
                byte[] bytes = readAll(in.getInputStream(entry));
                String[] add = ADD.get(entry.getName().replace(".class", ""));
                out.putNextEntry(new JarEntry(entry.getName()));
                out.write(add == null ? bytes : extend(bytes, add));
            }
            out.putNextEntry(new JarEntry("android/view/WindowInsets$Type.class"));
            out.write(insetTypes());
            out.putNextEntry(new JarEntry("java/util/function/Consumer.class"));
            out.write(consumer());
        }
    }

    private static byte[] extend(byte[] bytes, final String[] add) {
        ClassReader reader = new ClassReader(bytes);
        final ClassWriter writer = new ClassWriter(0);
        reader.accept(new ClassVisitor(ASM9, writer) {
            @Override public void visitEnd() {
                for (String a : add) {
                    if (a.startsWith("inner:")) {
                        super.visitInnerClass("android/view/WindowInsets$Type", "android/view/WindowInsets", "Type", ACC_PUBLIC | ACC_STATIC | ACC_FINAL);
                    } else if (a.contains("(")) {
                        boolean fixed = a.startsWith("static ");
                        int p = a.indexOf('(');
                        method(this.cv, fixed ? ACC_PUBLIC | ACC_STATIC : ACC_PUBLIC, a.substring(fixed ? 7 : 0, p), a.substring(p));
                    } else if (a.contains("=")) {
                        String[] kv = a.split("=");
                        super.visitField(ACC_PUBLIC | ACC_STATIC | ACC_FINAL, kv[0], "I", null, Integer.valueOf(kv[1])).visitEnd();
                    } else {
                        String[] kv = a.split(":");
                        super.visitField(ACC_PUBLIC | ACC_STATIC | ACC_FINAL, kv[0], kv[1], null, null).visitEnd();
                    }
                }
                super.visitEnd();
            }
        }, 0);
        return writer.toByteArray();
    }

    private static byte[] insetTypes() {
        ClassWriter w = new ClassWriter(0);
        w.visit(V1_7, ACC_PUBLIC | ACC_FINAL | ACC_SUPER, "android/view/WindowInsets$Type", null, "java/lang/Object", null);
        w.visitInnerClass("android/view/WindowInsets$Type", "android/view/WindowInsets", "Type", ACC_PUBLIC | ACC_STATIC | ACC_FINAL);
        for (String name : new String[] {"systemBars", "displayCutout", "ime"}) method(w, ACC_PUBLIC | ACC_STATIC, name, "()I");
        w.visitEnd();
        return w.toByteArray();
    }

    private static byte[] consumer() {
        ClassWriter w = new ClassWriter(0);
        w.visit(V1_7, ACC_PUBLIC | ACC_INTERFACE | ACC_ABSTRACT, "java/util/function/Consumer", "<T:Ljava/lang/Object;>Ljava/lang/Object;", "java/lang/Object", null);
        w.visitMethod(ACC_PUBLIC | ACC_ABSTRACT, "accept", "(Ljava/lang/Object;)V", "(TT;)V", null).visitEnd();
        w.visitEnd();
        return w.toByteArray();
    }

    /** A body that only throws, like every method in the library Google ships for compiling. */
    private static void method(ClassVisitor w, int access, String name, String desc) {
        MethodVisitor m = w.visitMethod(access, name, desc, null, null);
        m.visitCode();
        m.visitTypeInsn(NEW, "java/lang/RuntimeException");
        m.visitInsn(DUP);
        m.visitMethodInsn(INVOKESPECIAL, "java/lang/RuntimeException", "<init>", "()V", false);
        m.visitInsn(ATHROW);
        m.visitMaxs(2, 8);
        m.visitEnd();
    }

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        return out.toByteArray();
    }
}
