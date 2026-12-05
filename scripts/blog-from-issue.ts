// Writes the post in a blog issue to `content/blog/<slug>.md`. The issue is JSON with its number, title and body,
// from a file or standard input:
//
//   gh issue view 120 --json number,title,body | npm run blog:from-issue
//
// Images attached to the issue go into `public/blog/<slug>/` as WebP. Prints the post's slug.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { format, resolveConfig } from "prettier";

import { saveAttachments } from "./blog-images.ts";
import { type Issue, issueToPost } from "./blog-issue.ts";

const file = process.argv[2];
const issue = JSON.parse(readFileSync(file ?? process.stdin.fd, "utf8")) as Issue;

try {
  const { slug, source, images } = issueToPost(issue);
  const path = `content/blog/${slug}.md`;
  if (existsSync(path)) {
    throw new Error(`Blog issue #${issue.number}: ${path} already exists; give the post another slug`);
  }

  // The images first: a post isn't written without them.
  await saveAttachments(issue.number, images, `public/blog/${slug}`);
  writeFileSync(path, await format(source, { ...(await resolveConfig(path)), filepath: path }));
  console.log(slug);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
