import type { ReactNode } from "react";

import { EDGES, projectAll } from "~/components/Screensaver/tesseractGeometry";
import useBrowserValue from "~/hooks/useBrowserValue";
import { getTimeFormat } from "~/settings/clock";

import type {
  Accent,
  ClockFormat,
  Layout,
  ScreensaverDelay,
  ScreensaverStyle,
  Settings as SettingsValues,
  TextSize,
  Theme,
  Wallpaper,
} from "~/settings/settings";
import useSettings from "~/settings/useSettings";
import "./Settings.css";

type Option<Value> = { value: Value; label: string };

const LAYOUT_OPTIONS: Option<Layout>[] = [
  { value: "desktop", label: "Desktop" },
  { value: "classic", label: "Classic" },
];

const THEME_OPTIONS: Option<Theme>[] = [
  { value: "system", label: "Match system" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const ACCENT_OPTIONS: Option<Accent>[] = [
  { value: "blue", label: "Blue" },
  { value: "teal", label: "Teal" },
  { value: "purple", label: "Purple" },
  { value: "orange", label: "Orange" },
  { value: "rose", label: "Rose" },
];

const WALLPAPER_OPTIONS: Option<Wallpaper>[] = [
  { value: "ocean", label: "Ocean" },
  { value: "dusk", label: "Dusk" },
  { value: "forest", label: "Forest" },
  { value: "ember", label: "Ember" },
  { value: "graphite", label: "Graphite" },
];

const TEXT_SIZE_OPTIONS: Option<TextSize>[] = [
  { value: "small", label: "Small" },
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
];

const CLOCK_OPTIONS: Option<ClockFormat>[] = [
  { value: "auto", label: "Automatic" },
  { value: "12", label: "12-hour" },
  { value: "24", label: "24-hour" },
];

const SCREENSAVER_OPTIONS: Option<ScreensaverDelay>[] = [
  { value: "off", label: "Off" },
  { value: "2", label: "After 2 min" },
  { value: "5", label: "After 5 min" },
  { value: "10", label: "After 10 min" },
];

const SCREENSAVER_STYLE_OPTIONS: Option<ScreensaverStyle>[] = [
  { value: "logo", label: "Logo" },
  { value: "tesseract", label: "4D cube" },
];

// The tesseract's picture: the cube in one pose, turned part of the way inside out, from the screensaver's own maths.
const TESSERACT_POINTS = projectAll({ xw: 0.5, yw: 0.35, zx: 0.6 });

// What the screensaver shows, in miniature: the logo, or the tesseract as lines.
function ScreensaverPicture({ style }: { style: ScreensaverStyle }) {
  if (style === "logo") {
    return <img src="/screensaver.webp" alt="" draggable={false} />;
  }
  return (
    <svg viewBox="-1.8 -1.8 3.6 3.6">
      {EDGES.map(([from, to]) => (
        <line
          key={`${from}-${to}`}
          x1={TESSERACT_POINTS[from].x}
          y1={TESSERACT_POINTS[from].y}
          x2={TESSERACT_POINTS[to].x}
          y2={TESSERACT_POINTS[to].y}
          strokeOpacity={0.35 + ((TESSERACT_POINTS[from].near + TESSERACT_POINTS[to].near) / 2) * 0.6}
        />
      ))}
    </svg>
  );
}

// The clock's pictures: the time each format writes, 9:41 in the evening.
const EXAMPLE_TIME = new Date(2026, 0, 1, 21, 41);
const CLOCK_EXAMPLES: Record<ClockFormat, string> = { auto: "Auto", "12": "9:41 PM", "24": "21:41" };

// One setting as a group of radio buttons drawn as cards, each with a picture of its choice above its label.
function Choice<Name extends keyof SettingsValues>({
  name,
  legend,
  options,
  preview,
  compact = false,
}: {
  name: Name;
  legend: string;
  options: Option<SettingsValues[Name]>[];
  preview: (value: SettingsValues[Name]) => ReactNode;
  compact?: boolean;
}) {
  const [settings, update] = useSettings();

  return (
    <fieldset className="settings__field">
      <legend className="settings__label">{legend}</legend>
      <div className={`settings__options${compact ? " settings__options--compact" : ""}`}>
        {options.map((option) => (
          <label key={option.value} className="settings__option">
            <input
              className="settings__radio"
              type="radio"
              name={name}
              value={option.value}
              checked={settings[name] === option.value}
              onChange={() => update({ [name]: option.value })}
            />
            {preview(option.value)}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// The Settings window: how the site looks, for this visitor, in this browser.
function Settings() {
  const [{ screensaverStyle }] = useSettings();
  // Automatic's picture is the browser's own format, known only once the page runs in it: "Auto" before that.
  const autoExample = useBrowserValue(() => getTimeFormat("auto").format(EXAMPLE_TIME), CLOCK_EXAMPLES.auto);

  return (
    <div className="settings">
      <section className="settings__section" aria-labelledby="settings-appearance">
        <h2 id="settings-appearance" className="settings__heading">
          Appearance
        </h2>
        <Choice
          name="layout"
          legend="Layout"
          options={LAYOUT_OPTIONS}
          preview={(layout) =>
            layout === "desktop" ? (
              <span className="settings__layout settings__layout--desktop" aria-hidden="true">
                <span className="settings__layout-window" />
                <span className="settings__layout-bar" />
              </span>
            ) : (
              <span className="settings__layout settings__layout--classic" aria-hidden="true">
                <span className="settings__layout-bar" />
                <span className="settings__preview-line" />
                <span className="settings__preview-line settings__preview-line--short" />
              </span>
            )
          }
        />
        <Choice
          name="theme"
          legend="Theme"
          options={THEME_OPTIONS}
          preview={(theme) => (
            <span className={`settings__preview settings__preview--${theme}`} aria-hidden="true">
              <span className="settings__preview-bar" />
              <span className="settings__preview-line" />
              <span className="settings__preview-line settings__preview-line--short" />
            </span>
          )}
        />
        <Choice
          name="accent"
          legend="Accent colour"
          options={ACCENT_OPTIONS}
          compact
          preview={(accent) => <span className="settings__swatch" data-accent={accent} aria-hidden="true" />}
        />
        <Choice
          name="wallpaper"
          legend="Wallpaper"
          options={WALLPAPER_OPTIONS}
          compact
          preview={(wallpaper) => (
            <span className="settings__wallpaper" data-wallpaper={wallpaper} aria-hidden="true" />
          )}
        />
        <div className="settings__row">
          <Choice
            name="textSize"
            legend="Text size in windows"
            options={TEXT_SIZE_OPTIONS}
            compact
            preview={(size) => (
              <span className={`settings__sample settings__sample--${size}`} aria-hidden="true">
                Aa
              </span>
            )}
          />
          <Choice
            name="clock"
            legend="Clock"
            options={CLOCK_OPTIONS}
            compact
            preview={(clock) => (
              <span className="settings__sample settings__sample--time" aria-hidden="true">
                {clock === "auto" ? autoExample : CLOCK_EXAMPLES[clock]}
              </span>
            )}
          />
        </div>
        <Choice
          name="screensaver"
          legend="Screensaver"
          options={SCREENSAVER_OPTIONS}
          compact
          preview={(delay) => (
            <span className="settings__screensaver" aria-hidden="true">
              {delay === "off" ? null : <ScreensaverPicture style={screensaverStyle} />}
            </span>
          )}
        />
        <Choice
          name="screensaverStyle"
          legend="Screensaver shows"
          options={SCREENSAVER_STYLE_OPTIONS}
          compact
          preview={(style) => (
            <span className="settings__screensaver" aria-hidden="true">
              <ScreensaverPicture style={style} />
            </span>
          )}
        />
        <p className="settings__note">Settings are kept in this browser only.</p>
      </section>
    </div>
  );
}

export default Settings;
