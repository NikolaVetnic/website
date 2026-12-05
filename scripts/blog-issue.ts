import { Document, parse, type YAMLSeq } from "yaml";

import { type Attachment, takeAttachments } from "./blog-images.ts";

// A blog issue as GitHub gives it (`gh issue view --json number,title,body`, or `issue` in a workflow's event).
export type Issue = {
  number: number;
  title: string;
  body: string | null;
};

export type IssuePost = {
  slug: string;
  // The whole file: front matter, then Markdown.
  source: string;
  // Attached to the issue, to be saved in `public/blog/<slug>/` under the names the text now gives them.
  images: Attachment[];
};

// The fields of the issue forms in `.github/ISSUE_TEMPLATE/`, by their labels. The post's text comes last, and
// everything after its heading is the text, its own `###` headings included.
const FIELDS = ["Summary", "Tags", "Date", "Slug"];
const TEXT_FIELDS = ["Post", "Notes"];
const HEADING = /^### (.+)$/;
// What GitHub writes for an optional field left empty.
const NO_RESPONSE = "_No response_";

// The same rules as `app/blog/posts.server.ts`, which checks the post again when the site is built.
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseIssueForm(body: string): Record<string, string> {
  const fields: Record<string, string[]> = {};
  let current: string | undefined;
  let inText = false;

  for (const line of body.replace(/\r\n?/g, "\n").split("\n")) {
    const label = inText ? undefined : HEADING.exec(line)?.[1].trim();
    if (label && (FIELDS.includes(label) || TEXT_FIELDS.includes(label))) {
      current = label;
      inText = TEXT_FIELDS.includes(label);
      fields[current] = [];
    } else if (current) {
      fields[current].push(line);
    }
  }

  return Object.fromEntries(
    Object.entries(fields).map(([label, lines]) => {
      const value = lines.join("\n").trim();
      return [label, value === NO_RESPONSE ? "" : value];
    }),
  );
}

// Letters the site's languages use that don't come apart into a Latin letter and a mark.
const LETTERS: Record<string, string> = { æ: "ae", ø: "o", đ: "dj", ß: "ss", ł: "l", œ: "oe" };

// Lowercase Latin letters and digits joined by hyphens: "L-verb i norsk språk" is `l-verb-i-norsk-sprak`.
export function toSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[æøđßłœ]/g, (letter) => LETTERS[letter])
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// The calendar day in Belgrade, where the posts are written.
export function today(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade" }).format(now);
}

type FrontMatter = { title: string; date: string; summary: string; tags: string[] };

// Front matter as the other posts have it (tags as a flow list, `[a, b]`), then the Markdown.
export function toSource({ title, date, summary, tags }: FrontMatter, text: string): string {
  const frontMatter = new Document({ title, date, summary, ...(tags.length > 0 && { tags }) });
  if (tags.length > 0) {
    (frontMatter.get("tags", true) as YAMLSeq).flow = true;
  }
  return `---\n${frontMatter.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n\n${text.trim()}\n`;
}

const oneLine = (text: unknown) => (typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "");
const toTags = (tags: unknown) =>
  (Array.isArray(tags) ? tags : String(tags ?? "").split(",")).map((tag) => oneLine(tag).toLowerCase()).filter(Boolean);

// The fields both forms share, checked. The text field is the form's: Post for a finished post, Notes for an agent.
function readIssue(issue: Issue, day: string, textField: "Post" | "Notes") {
  const fail = (problem: string) => new Error(`Blog issue #${issue.number}: ${problem}`);
  const fields = parseIssueForm(issue.body ?? "");

  const title = issue.title.trim();
  if (!title) {
    throw fail("the issue needs a title, the post's title");
  }

  const text = fields[textField] ?? "";
  if (!text) {
    const other = textField === "Post" ? "Notes" : "Post";
    throw fail(
      fields[other]
        ? textField === "Post"
          ? "the issue holds notes for an agent to write up, not a post: label it blog:draft"
          : "the issue holds a finished post, not notes: label it blog:final"
        : `the ${textField} field is empty`,
    );
  }

  const slug = fields.Slug || toSlug(title);
  if (!SLUG.test(slug)) {
    throw fail(
      fields.Slug
        ? `the slug "${slug}" must be lowercase letters and digits joined by hyphens`
        : "no slug can be made from the title; give one in the Slug field",
    );
  }

  const date = fields.Date || day;
  if (!DATE.test(date) || Number.isNaN(Date.parse(date))) {
    throw fail(`the date "${date}" must be a day written as YYYY-MM-DD`);
  }

  return { fail, title, slug, date, summary: oneLine(fields.Summary), tags: toTags(fields.Tags), text };
}

export function issueToPost(issue: Issue, day = today()): IssuePost {
  const { fail, title, slug, date, summary, tags, text: post } = readIssue(issue, day, "Post");
  if (!summary) {
    throw fail("the Summary field is empty");
  }

  const { text, images } = takeAttachments(post, toSlug);
  return { slug, images, source: toSource({ title, date, summary, tags }, text) };
}

// What an agent gets from a blog:draft issue: the fields as the owner filled them in (an empty summary or no tags
// are the agent's to write) and the notes, their images written by the file names they're saved under.
export type Brief = FrontMatter & {
  issue: number;
  slug: string;
  notes: string;
  images: string[];
};

export function issueToBrief(issue: Issue, day = today()): { brief: Brief; images: Attachment[] } {
  const { title, slug, date, summary, tags, text } = readIssue(issue, day, "Notes");
  const { text: notes, images } = takeAttachments(text, toSlug);
  return {
    brief: { issue: issue.number, title, slug, date, summary, tags, notes, images: images.map(({ file }) => file) },
    images,
  };
}

// What the agent returns, as its JSON schema in the workflows says.
export type Draft = {
  title: string;
  summary: string;
  tags: string[];
  text: string;
  note: string;
};

function readDraft(draft: unknown, fail: (problem: string) => Error) {
  const { title, summary, tags, text } = (draft ?? {}) as Partial<Record<keyof Draft, unknown>>;
  if (typeof text !== "string" || !text.trim()) {
    throw fail("the agent returned no text");
  }
  if (/^---\s*$/m.test(text.trim().split("\n")[0])) {
    throw fail("the agent's text starts with front matter, which the script writes");
  }
  return { title: oneLine(title), summary: oneLine(summary), tags: toTags(tags), text };
}

// The post from the agent's draft. What the owner filled in wins over what the agent wrote: the summary, the tags,
// and the slug and date. The title is the agent's, the issue's title being the post's or what it's about.
export function draftToPost(brief: Brief, draft: unknown): { slug: string; source: string } {
  const fail = (problem: string) => new Error(`Blog issue #${brief.issue}: ${problem}`);
  const written = readDraft(draft, fail);
  const summary = brief.summary || written.summary;
  if (!summary) {
    throw fail("the agent wrote no summary");
  }

  return {
    slug: brief.slug,
    source: toSource(
      {
        title: written.title || brief.title,
        date: brief.date,
        summary,
        tags: brief.tags.length > 0 ? brief.tags : written.tags,
      },
      written.text,
    ),
  };
}

// A post revised by the agent: its date stays, the rest is the agent's revision (a field it left empty stays too).
export function revisePost(slug: string, source: string, draft: unknown): string {
  const fail = (problem: string) => new Error(`Blog post "${slug}": ${problem}`);
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source.replace(/\r\n?/g, "\n"));
  if (!match) {
    throw fail("the post has no front matter to revise");
  }

  const old = parse(match[1]) as Partial<FrontMatter>;
  const written = readDraft(draft, fail);
  return toSource(
    {
      title: written.title || String(old.title ?? ""),
      date: String(old.date ?? ""),
      summary: written.summary || String(old.summary ?? ""),
      tags: written.tags.length > 0 ? written.tags : toTags(old.tags),
    },
    written.text,
  );
}
