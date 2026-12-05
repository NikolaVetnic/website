import { describe, expect, it } from "vitest";

import { draftToPost, issueToBrief, issueToPost, parseIssueForm, revisePost, today, toSlug } from "./blog-issue";

// An issue body as GitHub writes it for the Blog post form.
const form = (fields: Record<string, string>) =>
  Object.entries({ Summary: "", Tags: "", Date: "", Slug: "", Post: "", ...fields })
    .map(([label, value]) => `### ${label}\n\n${value || "_No response_"}`)
    .join("\n\n");

const issue = (fields: Record<string, string>, title = "A new site") => ({ number: 7, title, body: form(fields) });

describe("parseIssueForm", () => {
  it("reads each field under its heading and leaves out empty ones", () => {
    expect(parseIssueForm(form({ Summary: "Short.", Post: "Text." }))).toEqual({
      Summary: "Short.",
      Tags: "",
      Date: "",
      Slug: "",
      Post: "Text.",
    });
  });

  it("keeps the text's own headings, even with a field's name, in the text", () => {
    const { Post, Summary } = parseIssueForm(form({ Summary: "Short.", Post: "One.\n\n### Summary\n\nTwo." }));
    expect(Summary).toBe("Short.");
    expect(Post).toBe("One.\n\n### Summary\n\nTwo.");
  });

  it("reads Windows line endings", () => {
    expect(parseIssueForm("### Summary\r\n\r\nShort.\r\n\r\n### Post\r\n\r\nOne.\r\nTwo.")).toEqual({
      Summary: "Short.",
      Post: "One.\nTwo.",
    });
  });
});

describe("toSlug", () => {
  it("spells the site's languages in Latin letters", () => {
    expect(toSlug("L-verb i norsk språk")).toBe("l-verb-i-norsk-sprak");
    expect(toSlug("Blåbærsyltetøy")).toBe("blabaersyltetoy");
    expect(toSlug("Đurđevdan, čak i ćevapi i žurka")).toBe("djurdjevdan-cak-i-cevapi-i-zurka");
  });

  it("joins words with single hyphens", () => {
    expect(toSlug("  Unity: pixel-perfect text (part 2)! ")).toBe("unity-pixel-perfect-text-part-2");
  });

  it("gives nothing for a title without Latin letters or digits", () => {
    expect(toSlug("Ђурђевдан")).toBe("");
  });
});

describe("today", () => {
  it("is the day in Belgrade", () => {
    expect(today(new Date("2026-12-05T23:30:00Z"))).toBe("2026-12-06");
    expect(today(new Date("2026-07-05T21:30:00Z"))).toBe("2026-07-05");
  });
});

describe("issueToPost", () => {
  it("writes the front matter the build checks, then the text", () => {
    expect(
      issueToPost(issue({ Summary: "Moved: a desktop.", Tags: "Site, Web dev", Post: "Text." }), "2026-10-25"),
    ).toEqual({
      slug: "a-new-site",
      images: [],
      source:
        '---\ntitle: A new site\ndate: 2026-10-25\nsummary: "Moved: a desktop."\ntags: [site, web dev]\n---\n\nText.\n',
    });
  });

  it("takes the date and slug the issue gives, and leaves out tags when there are none", () => {
    const post = issueToPost(issue({ Summary: "S.", Date: "2024-12-15", Slug: "hello", Post: "Text." }), "2026-10-25");
    expect(post).toEqual({
      slug: "hello",
      images: [],
      source: "---\ntitle: A new site\ndate: 2024-12-15\nsummary: S.\n---\n\nText.\n",
    });
  });

  it("writes the issue's images by the file names they're saved under", () => {
    const url = "https://github.com/user-attachments/assets/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0";
    const { source, images } = issueToPost(
      issue({ Summary: "S.", Post: `One.\n\n<img alt="Skrivebord" src="${url}" />` }),
    );
    expect(source).toMatch(/\n\nOne\.\n\n!\[Skrivebord\]\(skrivebord\.webp\)\n$/);
    expect(images).toEqual([{ url, file: "skrivebord.webp" }]);
  });

  it("fails on a malformed or missing field, with the issue's number", () => {
    const fails = (fields: Record<string, string>, problem: RegExp, title?: string) =>
      expect(() => issueToPost(issue({ Summary: "S.", Post: "Text.", ...fields }, title))).toThrow(problem);

    fails({ Summary: "" }, /^Blog issue #7: the Summary field is empty/);
    fails({ Post: "" }, /Post field is empty/);
    fails({ Date: "15.12.2024" }, /date "15\.12\.2024"/);
    fails({ Slug: "Hello World" }, /slug "Hello World"/);
    fails({}, /give one in the Slug field/, "Ђурђевдан");
    fails({}, /needs a title/, " ");
  });

  it("points notes for an agent to the draft label", () => {
    const notes = { number: 7, title: "Notes", body: "### Summary\n\nS.\n\n### Notes\n\nPoints." };
    expect(() => issueToPost(notes)).toThrow(/blog:draft/);
  });
});

// An issue body as GitHub writes it for the Blog post from notes form.
const notes = (fields: Record<string, string>, title = "Ideas about a desk") => ({
  number: 9,
  title,
  body: Object.entries({ Summary: "", Tags: "", Date: "", Slug: "", Notes: "", ...fields })
    .map(([label, value]) => `### ${label}\n\n${value || "_No response_"}`)
    .join("\n\n"),
});

const draft = { title: "My new desk", summary: "A desk.", tags: ["Site"], text: "## 1 Desk\n\nText.", note: "Fine." };

describe("issueToBrief", () => {
  it("gives the agent the fields as filled in and the notes, their images by file name", () => {
    const url = "https://github.com/user-attachments/assets/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0";
    const { brief, images } = issueToBrief(notes({ Tags: "Site", Notes: `- a desk\n\n![Desk](${url})` }), "2026-12-05");
    expect(brief).toEqual({
      issue: 9,
      title: "Ideas about a desk",
      slug: "ideas-about-a-desk",
      date: "2026-12-05",
      summary: "",
      tags: ["site"],
      notes: "- a desk\n\n![Desk](desk.webp)",
      images: ["desk.webp"],
    });
    expect(images).toEqual([{ url, file: "desk.webp" }]);
  });

  it("points a finished post to the final label, and fails on empty notes", () => {
    expect(() => issueToBrief(issue({ Summary: "S.", Post: "Text." }))).toThrow(/blog:final/);
    expect(() => issueToBrief(notes({}))).toThrow(/^Blog issue #9: the Notes field is empty/);
  });
});

describe("draftToPost", () => {
  const { brief } = issueToBrief(notes({ Notes: "- a desk" }), "2026-12-05");

  it("writes the agent's title, summary, tags and text, at the slug and date of the issue", () => {
    expect(draftToPost(brief, draft)).toEqual({
      slug: "ideas-about-a-desk",
      source: "---\ntitle: My new desk\ndate: 2026-12-05\nsummary: A desk.\ntags: [site]\n---\n\n## 1 Desk\n\nText.\n",
    });
  });

  it("keeps the summary and tags the owner gave", () => {
    const { brief } = issueToBrief(notes({ Summary: "Mine.", Tags: "code", Notes: "- a desk" }), "2026-12-05");
    expect(draftToPost(brief, draft).source).toMatch(
      /^---\ntitle: My new desk\ndate: 2026-12-05\nsummary: Mine\.\ntags: \[code\]\n/,
    );
  });

  it("takes the issue's title when the agent gives none", () => {
    expect(draftToPost(brief, { ...draft, title: " " }).source).toMatch(/^---\ntitle: Ideas about a desk\n/);
  });

  it("fails on a draft without text or summary, or with front matter of its own", () => {
    expect(() => draftToPost(brief, { ...draft, text: "" })).toThrow(/^Blog issue #9: the agent returned no text/);
    expect(() => draftToPost(brief, null)).toThrow(/no text/);
    expect(() => draftToPost(brief, { ...draft, summary: "" })).toThrow(/no summary/);
    expect(() => draftToPost(brief, { ...draft, text: "---\ntitle: X\n---\n\nText." })).toThrow(/front matter/);
  });
});

describe("revisePost", () => {
  const source = "---\ntitle: Old\ndate: 2024-12-15\nsummary: Old summary.\ntags: [code]\n---\n\nOld text.\n";

  it("keeps the date and writes the revision", () => {
    expect(revisePost("old", source, { ...draft, tags: [] })).toBe(
      "---\ntitle: My new desk\ndate: 2024-12-15\nsummary: A desk.\ntags: [code]\n---\n\n## 1 Desk\n\nText.\n",
    );
  });

  it("fails on a post without front matter, with its slug", () => {
    expect(() => revisePost("old", "Text.", draft)).toThrow(/^Blog post "old": the post has no front matter/);
  });
});
