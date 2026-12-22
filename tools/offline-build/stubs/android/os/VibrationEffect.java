package android.os;

public abstract class VibrationEffect {
    public static final int EFFECT_DOUBLE_CLICK = 1;
    public static VibrationEffect createPredefined(int effect) { throw new RuntimeException("Stub!"); }
    public static VibrationEffect createWaveform(long[] timings, int repeat) { throw new RuntimeException("Stub!"); }
}
