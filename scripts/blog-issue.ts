import { Document, type YAMLSeq } from "yaml";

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

export function issueToPost(issue: Issue, day = today()): IssuePost {
  const fail = (problem: string) => new Error(`Blog issue #${issue.number}: ${problem}`);
  const fields = parseIssueForm(issue.body ?? "");

  const title = issue.title.trim();
  if (!title) {
    throw fail("the issue needs a title, the post's title");
  }

  const post = fields.Post ?? "";
  if (!post) {
    throw fail(
      fields.Notes
        ? "the issue holds notes for an agent to write up, not a post: label it blog:draft"
        : "the Post field is empty",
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

  const summary = fields.Summary?.replace(/\s+/g, " ") ?? "";
  if (!summary) {
    throw fail("the Summary field is empty");
  }

  const tags = (fields.Tags ?? "")
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

  const frontMatter = new Document({ title, date, summary, ...(tags.length > 0 && { tags }) });
  if (tags.length > 0) {
    (frontMatter.get("tags", true) as YAMLSeq).flow = true;
  }

  const { text, images } = takeAttachments(post, toSlug);
  return {
    slug,
    images,
    source: `---\n${frontMatter.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n\n${text}\n`,
  };
}
