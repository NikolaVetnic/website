import { describe, expect, it } from "vitest";

import { DESKTOP_APPS } from "~/desktop/apps";
import { getSectionId, getSiteSections } from "./sections";

describe("getSiteSections", () => {
  it("has every app on the desktop, in its order", () => {
    expect(getSiteSections().map((section) => section.app.id)).toEqual(DESKTOP_APPS.map((app) => app.id));
  });

  it("lists the tabs and the folders' apps", () => {
    const pages = Object.fromEntries(getSiteSections().map((section) => [section.app.id, section.pages]));
    expect(pages.about).toEqual([
      { title: "Bio", path: "/about" },
      { title: "Resume", path: "/about/resume" },
    ]);
    expect(pages.projects.map((page) => page.path)).toEqual(["/projects", "/projects/open-source"]);
    expect(pages.music.map((page) => page.path)).toEqual(["/music", "/music/bands", "/music/soundtracks"]);
    expect(pages.games.map((page) => page.path)).toContain("/games/sodhara");
    expect(pages.contact).toEqual([]);
  });
});

describe("getSectionId", () => {
  it("puts an app in a folder under its folder", () => {
    expect(getSectionId("sodhara")).toBe("games");
    expect(getSectionId("blog")).toBe("blog");
  });
});
