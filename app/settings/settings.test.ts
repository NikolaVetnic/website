import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { APPLY_SETTINGS_SCRIPT, applySettings, DEFAULT_SETTINGS, saveSettings, SETTINGS_KEY } from "./settings";

// A browser with storage, a light or dark system, and an <html> element, enough for the settings.
function stubBrowser({ stored = null as string | null, systemIsDark = false, storage = true } = {}) {
  const items = new Map<string, string>(stored === null ? [] : [[SETTINGS_KEY, stored]]);
  const root = { dataset: {} as Record<string, string>, style: {} as Record<string, string> };
  const localStorage = {
    getItem: (key: string) => {
      if (!storage) throw new Error("SecurityError");
      return items.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (!storage) throw new Error("SecurityError");
      items.set(key, value);
    },
  };
  vi.stubGlobal("window", { localStorage, matchMedia: () => ({ matches: systemIsDark }) });
  vi.stubGlobal("document", { documentElement: root });
  return { root, items };
}

describe("applySettings", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("follows the system by default", () => {
    expect(applySettings()).toEqual(DEFAULT_SETTINGS);

    const { root } = stubBrowser({ systemIsDark: true });
    applySettings();
    expect(root.dataset.theme).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("applies a stored theme over the system's", () => {
    const { root } = stubBrowser({ stored: '{"theme":"light"}', systemIsDark: true });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, theme: "light" });
    expect(root.dataset.theme).toBe("light");
  });

  it("puts the accent on the page", () => {
    const { root } = stubBrowser({ stored: '{"accent":"teal"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, accent: "teal" });
    expect(root.dataset.accent).toBe("teal");

    const fresh = stubBrowser();
    applySettings();
    expect(fresh.root.dataset.accent).toBe("blue");
  });

  it("puts the wallpaper on the page", () => {
    const { root } = stubBrowser({ stored: '{"wallpaper":"forest"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, wallpaper: "forest" });
    expect(root.dataset.wallpaper).toBe("forest");
  });

  it("puts the text size on the page", () => {
    const { root } = stubBrowser({ stored: '{"textSize":"large"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, textSize: "large" });
    expect(root.dataset.textSize).toBe("large");
  });

  it("puts the layout on the page", () => {
    const { root } = stubBrowser({ stored: '{"layout":"classic"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, layout: "classic" });
    expect(root.dataset.layout).toBe("classic");

    const fresh = stubBrowser({ stored: '{"layout":"tiles"}' });
    applySettings();
    expect(fresh.root.dataset.layout).toBe("desktop");
  });

  it("reads the screensaver's delay", () => {
    stubBrowser({ stored: '{"screensaver":"off"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, screensaver: "off" });

    stubBrowser({ stored: '{"screensaver":"7"}' });
    expect(applySettings().screensaver).toBe(DEFAULT_SETTINGS.screensaver);
  });

  it("reads what the screensaver shows", () => {
    stubBrowser({ stored: '{"screensaverStyle":"tesseract"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, screensaverStyle: "tesseract" });

    stubBrowser({ stored: '{"screensaverStyle":"cube"}' });
    expect(applySettings().screensaverStyle).toBe(DEFAULT_SETTINGS.screensaverStyle);
  });

  it("reads the clock format", () => {
    stubBrowser({ stored: '{"clock":"24"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, clock: "24" });
  });

  it("keeps the settings it can use when others are wrong", () => {
    stubBrowser({ stored: '{"theme":"dark","accent":"chartreuse"}' });
    expect(applySettings()).toEqual({ ...DEFAULT_SETTINGS, theme: "dark" });
  });

  it("falls back to the defaults for anything it can't use", () => {
    for (const stored of ["not json", "null", "[]", '{"theme":"purple"}', '{"theme":1}']) {
      stubBrowser({ stored });
      expect(applySettings(), stored).toEqual(DEFAULT_SETTINGS);
    }
    stubBrowser({ storage: false });
    expect(applySettings()).toEqual(DEFAULT_SETTINGS);
  });

  beforeEach(() => stubBrowser());
});

describe("saveSettings", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("stores the settings and applies them", () => {
    const { root, items } = stubBrowser();
    const settings = { ...DEFAULT_SETTINGS, theme: "dark" as const };
    expect(saveSettings(settings)).toEqual(settings);
    expect(JSON.parse(items.get(SETTINGS_KEY) ?? "")).toEqual(settings);
    expect(root.dataset.theme).toBe("dark");
  });

  it("applies them even when they can't be stored", () => {
    const { root } = stubBrowser({ storage: false });
    saveSettings({ ...DEFAULT_SETTINGS, theme: "dark" });
    expect(root.dataset.theme).toBe("dark");
  });
});

describe("the inline script", () => {
  afterEach(() => vi.unstubAllGlobals());

  // Run as the browser runs it, from its text alone: it may not use anything from outside itself.
  it("applies the stored settings on its own", () => {
    const { root } = stubBrowser({
      stored: '{"theme":"dark","accent":"rose","wallpaper":"dusk","textSize":"small","layout":"classic"}',
    });
    new Function(APPLY_SETTINGS_SCRIPT)();
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.accent).toBe("rose");
    expect(root.dataset.wallpaper).toBe("dusk");
    expect(root.dataset.textSize).toBe("small");
    expect(root.dataset.layout).toBe("classic");

    const fresh = stubBrowser({ systemIsDark: false });
    new Function(APPLY_SETTINGS_SCRIPT)();
    expect(fresh.root.dataset.theme).toBe("light");
  });
});
