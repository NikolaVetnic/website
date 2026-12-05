import { ABOUT_TABS } from "~/about/about";
import { DESKTOP_APPS, getApp, getAppPath, getFolderApps, type AppId, type DesktopApp } from "~/desktop/apps";
import { MUSIC_TABS } from "~/music/music";
import { PROJECTS_TABS } from "~/projects/projects";

export type SitePage = { title: string; path: string };

// One app of the desktop as a section of the classic view: its own page, and the pages inside it.
export type SiteSection = { app: DesktopApp; path: string; pages: SitePage[] };

// The pages of the apps that have tabs, from the same lists their windows draw the tabs from.
const TAB_PAGES: Partial<Record<AppId, SitePage[]>> = {
  about: ABOUT_TABS,
  projects: PROJECTS_TABS,
  music: MUSIC_TABS,
};

// Every app on the desktop, in its order, with its tabs or, for a folder, the apps in it: the classic view's menu
// and its overview of the site. The first tab is the app's own page, listed all the same, so every tab has a name.
export function getSiteSections(): SiteSection[] {
  return DESKTOP_APPS.map((app) => {
    const pages =
      TAB_PAGES[app.id] ?? getFolderApps(app.id).map((inner) => ({ title: inner.title, path: getAppPath(inner.id) }));
    return { app, path: getAppPath(app.id), pages: pages.map(({ title, path }) => ({ title, path })) };
  });
}

// The section an app belongs to: its folder's, if it's in one.
export function getSectionId(id: AppId): AppId {
  return getApp(id).folder ?? id;
}
