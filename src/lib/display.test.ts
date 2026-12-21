import { describe, expect, it } from "vitest";
import { DEFAULT_DISPLAY, DISPLAY_SCRIPT, parseDisplay } from "@/lib/display";

describe("accessibility settings", () => {
  it("reads back what the menu saved", () => {
    expect(parseDisplay(JSON.stringify({ fs: 1.25, theme: "dark" }))).toEqual({ fs: 1.25, theme: "dark" });
    expect(parseDisplay(JSON.stringify({ fs: 1.12, theme: "auto" }))).toEqual({ fs: 1.12, theme: "auto" });
  });

  it("falls back to the default for nothing, broken JSON or unknown values", () => {
    expect(parseDisplay(null)).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay("{oops")).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay("7")).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay(JSON.stringify({ fs: 9, theme: "pink" }))).toEqual(DEFAULT_DISPLAY);
    expect(parseDisplay(JSON.stringify({ fs: 1.12 }))).toEqual({ fs: 1.12, theme: "auto" });
  });

  it("applies a saved setting before the page is drawn", () => {
    const style = new Map<string, string>();
    const root = { style: { setProperty: (k: string, v: string) => style.set(k, String(v)) }, dataset: {} as Record<string, string> };
    const run = (saved: string | null) => {
      style.clear();
      root.dataset = {};
      new Function("localStorage", "document", DISPLAY_SCRIPT)({ getItem: () => saved }, { documentElement: root });
    };
    run(JSON.stringify({ fs: 1.25, theme: "dark" }));
    expect(style.get("--fs")).toBe("1.25");
    expect(root.dataset.theme).toBe("dark");
    run(JSON.stringify({ fs: 1, theme: "auto" }));
    expect(style.size).toBe(0);
    expect(root.dataset.theme).toBeUndefined();
    run("{oops");
    expect(style.size).toBe(0);
  });
});
