import { useEffect, useRef } from "react";
import { Link } from "react-router";

import { getSectionId, getSiteSections } from "~/classic/sections";
import type { AppId } from "~/desktop/apps";
import { SITE_NAME } from "~/meta";
import useSettings from "~/settings/useSettings";
import "./ClassicHeader.css";

const SECTIONS = getSiteSections();

type ClassicHeaderProps = {
  // The app on screen, whose section the menu marks; null on the home page.
  currentId: AppId | null;
};

// The classic view's menu across the top: the site's name, which leads home, a link to every app on the desktop, and
// the way back to the desktop. Always in the page, and shown only in the classic view (ClassicHeader.css).
function ClassicHeader({ currentId }: ClassicHeaderProps) {
  const [, update] = useSettings();
  const current = currentId ? getSectionId(currentId) : null;
  const linksRef = useRef<HTMLUListElement | null>(null);

  // On a narrow screen the menu scrolls sideways; the current section's link is brought into it.
  useEffect(() => {
    linksRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);

  const showDesktop = () => {
    update({ layout: "desktop" });
    // The stylesheets switch at once; the taskbar's button for coming back takes the focus from this one.
    document.getElementById("layout-switch-classic")?.focus();
  };

  return (
    <header className="classic-header">
      <Link className="classic-header__brand" to="/">
        <img className="classic-header__logo" src="/icon-192.png" alt="" width={28} height={28} draggable={false} />
        <span>{SITE_NAME}</span>
      </Link>
      <nav className="classic-header__nav" aria-label="Site">
        <ul ref={linksRef} className="classic-header__links">
          {SECTIONS.map(({ app, path }) => (
            <li key={app.id}>
              <Link className="classic-header__link" to={path} aria-current={app.id === current ? "page" : undefined}>
                {app.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <button
        id="layout-switch-desktop"
        type="button"
        className="classic-header__switch"
        title="Show the site as a desktop, with icons and windows"
        onClick={showDesktop}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="13" rx="2" />
          <path d="M8 20h8M12 17v3" />
        </svg>
        Desktop view
      </button>
    </header>
  );
}

export default ClassicHeader;
