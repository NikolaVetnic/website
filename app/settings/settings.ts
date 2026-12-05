// The visitor's appearance settings, kept in their browser. The pre-rendered page has the defaults; a script in
// the page's <head> applies the stored ones before the first paint (see root.tsx), and SettingsProvider keeps
// them in step afterwards.

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const ACCENTS = ["blue", "teal", "purple", "orange", "rose"] as const;
export type Accent = (typeof ACCENTS)[number];

export const WALLPAPERS = ["ocean", "dusk", "forest", "ember", "graphite"] as const;
export type Wallpaper = (typeof WALLPAPERS)[number];

export const TEXT_SIZES = ["small", "normal", "large"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

// The taskbar clock: as the browser's language has it, or 12 or 24 hours. Only the clock reads it, not the stylesheets.
export const CLOCK_FORMATS = ["auto", "12", "24"] as const;
export type ClockFormat = (typeof CLOCK_FORMATS)[number];

// The screensaver: off, or the minutes without a press, a move or a key before it starts. Only the Screensaver reads it.
export const SCREENSAVER_DELAYS = ["off", "2", "5", "10"] as const;
export type ScreensaverDelay = (typeof SCREENSAVER_DELAYS)[number];

// What the screensaver shows: a tesseract (a 4D cube) turning, the default, or the logo floating across the screen.
// Only the Screensaver and its pictures in Settings read it.
export const SCREENSAVER_STYLES = ["tesseract", "logo"] as const;
export type ScreensaverStyle = (typeof SCREENSAVER_STYLES)[number];

// How the site is laid out: as a desktop with icons and windows, or as an ordinary website with a menu across the top,
// one page at a time (the classic view).
export const LAYOUTS = ["desktop", "classic"] as const;
export type Layout = (typeof LAYOUTS)[number];

export type Settings = {
  theme: Theme;
  accent: Accent;
  wallpaper: Wallpaper;
  textSize: TextSize;
  clock: ClockFormat;
  screensaver: ScreensaverDelay;
  screensaverStyle: ScreensaverStyle;
  layout: Layout;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accent: "blue",
  wallpaper: "ocean",
  textSize: "normal",
  clock: "auto",
  screensaver: "5",
  screensaverStyle: "tesseract",
  layout: "desktop",
};

export const SETTINGS_KEY = "appearance";

// The allowed values of each setting, so stored values are checked rather than trusted.
export const SETTING_VALUES: { [Name in keyof Settings]: readonly Settings[Name][] } = {
  theme: THEMES,
  accent: ACCENTS,
  wallpaper: WALLPAPERS,
  textSize: TEXT_SIZES,
  clock: CLOCK_FORMATS,
  screensaver: SCREENSAVER_DELAYS,
  screensaverStyle: SCREENSAVER_STYLES,
  layout: LAYOUTS,
};

// Puts settings on <html>, where the stylesheets read them (`data-theme`, `color-scheme` for scrollbars and form
// controls, `data-accent`, `data-wallpaper`, `data-text-size`, `data-layout`), and returns them: the given ones, else
// the stored ones. A setting that is missing or not allowed gets its default, so an old or edited entry never breaks
// the page, and storage can be unavailable (private windows, blocked site data). Self-contained, with no imports or
// outside names, because its source also runs as the inline script in <head>, before anything else.
export function applyStoredSettings(
  key: string,
  allowed: Record<string, readonly string[]>,
  defaults: Settings,
  given?: Settings,
): Settings {
  let source: Record<string, unknown> = given ?? {};
  if (!given) {
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "{}");
      source = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      // Unavailable or not JSON: the defaults.
    }
  }

  const settings: Record<string, string> = { ...defaults };
  for (const name of Object.keys(defaults)) {
    const value = source[name];
    if (typeof value === "string" && allowed[name].includes(value)) {
      settings[name] = value;
    }
  }

  const dark =
    settings.theme === "dark" ||
    (settings.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";
  root.dataset.accent = settings.accent;
  root.dataset.wallpaper = settings.wallpaper;
  root.dataset.textSize = settings.textSize;
  root.dataset.layout = settings.layout;

  return settings as Settings;
}

// Applies the stored settings, or the given ones.
export function applySettings(given?: Settings): Settings {
  return applyStoredSettings(SETTINGS_KEY, SETTING_VALUES, DEFAULT_SETTINGS, given);
}

// Stores the settings and applies them. Without storage they last until the visitor leaves the page.
export function saveSettings(settings: Settings): Settings {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Not stored; applied all the same.
  }
  return applySettings(settings);
}

// The inline script for <head>: applyStoredSettings with this module's key, values and defaults.
export const APPLY_SETTINGS_SCRIPT = `(${applyStoredSettings.toString()})(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(
  SETTING_VALUES,
)}, ${JSON.stringify(DEFAULT_SETTINGS)});`;
