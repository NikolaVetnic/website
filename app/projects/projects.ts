import { OPEN_SOURCE_PATH } from "./open-source";

export const PROJECT_STATUSES = ["finished", "in-progress"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const STATUS_LABELS: Record<ProjectStatus, string> = { finished: "Finished", "in-progress": "In progress" };

export type ProjectSummary = {
  slug: string;
  title: string;
  // One line, for the card and for search engines.
  summary: string;
  // When it was worked on, as it reads: `2021`, `2020–2021`.
  years: string;
  status: ProjectStatus;
  tech: string[];
  // Where its code is, an https:// link.
  repo: string;
  // The card's picture, from the site root (`/projects/<slug>/card.webp`), if it has one.
  image?: string;
};

export type Project = ProjectSummary & {
  // Shown before the others.
  featured: boolean;
  // Rendered from Markdown at build time.
  html: string;
};

// The Projects window's tabs, in their order; the first is the window's own page.
export const PROJECTS_TABS = [
  { title: "Projects", path: "/projects" },
  { title: "Open source", path: OPEN_SOURCE_PATH },
];

export function getProjectPath(slug: string): string {
  return `/projects/${slug}`;
}

export function toProjectSummary({ slug, title, summary, years, status, tech, repo, image }: Project): ProjectSummary {
  return { slug, title, summary, years, status, tech, repo, ...(image ? { image } : {}) };
}
