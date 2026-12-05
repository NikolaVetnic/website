// A blog:draft issue, written up by an agent that only reads. The script does the writing:
//
//   npm run blog:draft -- prepare < issue.json   the brief for the agent in .blog-brief.json, the images saved
//   npm run blog:draft -- write < draft.json     the post from the agent's draft and the brief
//   npm run blog:draft -- revise <slug> < draft.json   the post rewritten from the agent's revision
//
// The issue is JSON with its number, title and body; a draft is the agent's JSON (see Draft). Prints the slug.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { format, resolveConfig } from "prettier";

import { saveAttachments } from "./blog-images.ts";
import { type Brief, draftToPost, type Issue, issueToBrief, revisePost } from "./blog-issue.ts";

const BRIEF = ".blog-brief.json";

const [command, slugArgument] = process.argv.slice(2);
const input = () => JSON.parse(readFileSync(process.stdin.fd, "utf8")) as unknown;
const write = async (path: string, source: string) =>
  writeFileSync(path, await format(source, { ...(await resolveConfig(path)), filepath: path }));

try {
  if (command === "prepare") {
    const issue = input() as Issue;
    const { brief, images } = issueToBrief(issue);
    if (existsSync(`content/blog/${brief.slug}.md`)) {
      throw new Error(
        `Blog issue #${issue.number}: content/blog/${brief.slug}.md already exists; give the post another slug`,
      );
    }
    await saveAttachments(issue.number, images, `public/blog/${brief.slug}`);
    writeFileSync(BRIEF, `${JSON.stringify(brief, null, 2)}\n`);
    console.log(brief.slug);
  } else if (command === "write") {
    const brief = JSON.parse(readFileSync(BRIEF, "utf8")) as Brief;
    const { slug, source } = draftToPost(brief, input());
    await write(`content/blog/${slug}.md`, source);
    console.log(slug);
  } else if (command === "revise" && slugArgument) {
    const path = `content/blog/${slugArgument}.md`;
    await write(path, revisePost(slugArgument, readFileSync(path, "utf8"), input()));
    console.log(slugArgument);
  } else {
    throw new Error("Usage: blog-draft prepare | write | revise <slug>, with JSON on standard input");
  }
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
