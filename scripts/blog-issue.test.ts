import { describe, expect, it } from "vitest";

import { issueToPost, parseIssueForm, today, toSlug } from "./blog-issue";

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
