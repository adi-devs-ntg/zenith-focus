$Code = @'
using System;
using System.Runtime.InteropServices;
public class WP {
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string n);
    [DllImport("user32.dll")] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc f, IntPtr l);
    public delegate bool EnumWindowsProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr c, string cn, string tn);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr c, IntPtr p);
    public static void Attach(IntPtr hwnd) {
        IntPtr p = FindWindow("Progman", null);
        IntPtr r = IntPtr.Zero;
        SendMessageTimeout(p, 0x052C, IntPtr.Zero, IntPtr.Zero, 0x0, 1000, out r);
        IntPtr w = IntPtr.Zero;
        EnumWindows((h, l) => {
            IntPtr x = FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
            if (x != IntPtr.Zero) w = FindWindowEx(IntPtr.Zero, h, "WorkerW", null);
            return true;
        }, IntPtr.Zero);
        if (w != IntPtr.Zero) SetParent(hwnd, w);
    }
}
'@
Add-Type -TypeDefinition $Code
[WP]::Attach([IntPtr]$args[0])
