import { useCallback, useRef, useState } from "react";

import { getApp, type AppId } from "~/desktop/apps";
import type { DesktopWindow } from "~/desktop/windows";
import usePhoneLayout from "~/hooks/usePhoneLayout";
import useSettings from "~/settings/useSettings";
import Clock from "./Clock";
import StartMenu from "./StartMenu";
import "./Taskbar.css";

type TaskbarProps = {
  windows: DesktopWindow[];
  focusedId: AppId | null;
  onToggle: (id: AppId) => void;
  onShowDesktop: () => void;
  onOpenApp: (id: AppId) => void;
};

// The logo opens the start menu, and the slim button at the far right shows the desktop; on a phone that button is a
// home button, before the clock. Beside the clock, a button switches to the classic view, for visitors who would
// rather have an ordinary website.
function Taskbar({ windows, focusedId, onToggle, onShowDesktop, onOpenApp }: TaskbarProps) {
  const isPhone = usePhoneLayout();
  const [, updateSettings] = useSettings();
  const homeRef = useRef<HTMLButtonElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = useCallback((refocus: boolean) => {
    setIsMenuOpen(false);
    if (refocus) {
      homeRef.current?.focus();
    }
  }, []);

  const showClassic = () => {
    setIsMenuOpen(false);
    updateSettings({ layout: "classic" });
    // The stylesheets switch at once; the menu's button for coming back takes the focus from this one.
    document.getElementById("layout-switch-desktop")?.focus();
  };

  return (
    <footer className="taskbar">
      <button
        ref={homeRef}
        type="button"
        className="taskbar__home"
        aria-label="Start"
        aria-haspopup="dialog"
        aria-expanded={isMenuOpen}
        onClick={() => setIsMenuOpen(!isMenuOpen)}
      >
        <img className="taskbar__logo" src="/icon-192.png" alt="" draggable={false} />
      </button>
      {isMenuOpen ? <StartMenu isPhone={isPhone} onOpenApp={onOpenApp} onClose={closeMenu} /> : null}
      <ul className="taskbar__windows" aria-label="Open windows">
        {windows.map(({ id, isMinimized }) => {
          const app = getApp(id);
          const className = [
            "taskbar__window",
            id === focusedId ? "taskbar__window--focused" : "",
            isMinimized ? "taskbar__window--minimized" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <li key={id}>
              <button
                type="button"
                className={className}
                // Where its window shrinks to when minimized (launch.ts).
                data-app-id={id}
                aria-pressed={id === focusedId}
                onClick={() => onToggle(id)}
              >
                <img className="taskbar__icon" src={app.icon} alt="" draggable={false} />
                <span className="taskbar__title">{app.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        id="layout-switch-classic"
        type="button"
        className="taskbar__classic"
        title="Show the site as an ordinary website, with a menu"
        onClick={showClassic}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M4 8h16M8 12h8M8 16h5" />
        </svg>
        <span className="taskbar__classic-label">Classic view</span>
      </button>
      <Clock />
      <button
        type="button"
        className="taskbar__show-desktop"
        aria-label="Show the desktop"
        title="Show the desktop"
        onClick={onShowDesktop}
      >
        <svg className="taskbar__house" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 11 12 4l8 7" />
          <path d="M6.5 9.5V19h4v-5h3v5h4V9.5" />
        </svg>
      </button>
    </footer>
  );
}

export default Taskbar;
