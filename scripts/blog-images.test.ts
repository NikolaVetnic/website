import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { saveAttachments, takeAttachments } from "./blog-images";
import { toSlug } from "./blog-issue";

const ASSET = "https://github.com/user-attachments/assets/0b1c2d3e-4f50-6172-8394-a5b6c7d8e9f0";
const OTHER = "https://github.com/user-attachments/assets/11111111-2222-3333-4444-555555555555";

describe("takeAttachments", () => {
  it("writes an image GitHub dropped into the issue by its file name", () => {
    const { text, images } = takeAttachments(
      `One.\n\n<img width="1024" height="768" alt="Screenshot 2026-12-05 at 09.12.33" src="${ASSET}" />\n\nTwo.`,
      toSlug,
    );
    expect(text).toBe("One.\n\n![Screenshot 2026-12-05 at 09.12.33](screenshot-2026-12-05-at-09-12-33.webp)\n\nTwo.");
    expect(images).toEqual([{ url: ASSET, file: "screenshot-2026-12-05-at-09-12-33.webp" }]);
  });

  it("keeps a Markdown image's alt text and caption", () => {
    const { text } = takeAttachments(`![The [new] desk](${ASSET} "My desk, in winter")`, toSlug);
    expect(text).toBe('![The new desk](the-new-desk.webp "My desk, in winter")');
  });

  it("gives each image a file of its own, and the same image the same file", () => {
    const { text, images } = takeAttachments(`![Desk](${ASSET})\n\n![Desk](${OTHER})\n\n![](${ASSET})`, toSlug);
    expect(text).toBe("![Desk](desk.webp)\n\n![Desk](desk-2.webp)\n\n![](desk.webp)");
    expect(images.map(({ file }) => file)).toEqual(["desk.webp", "desk-2.webp"]);
  });

  it("names an image without alt text image", () => {
    expect(takeAttachments(`<img src="${ASSET}">`, toSlug).text).toBe("![](image.webp)");
  });

  it("leaves images from elsewhere and the post's own files as they are", () => {
    const text = '![Logo](https://example.com/logo.png)\n\n<img src="https://example.com/a.png">\n\n![Local](desk.jpg)';
    expect(takeAttachments(text, toSlug)).toEqual({ text, images: [] });
  });
});

// A response like fetch's, from bytes or a status.
const respond = (body: Buffer | string, status = 200) => new Response(new Uint8Array(Buffer.from(body)), { status });
const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#3a6ea5" } })
    .png()
    .toBuffer();

describe("saveAttachments", () => {
  const dir = () => path.join(mkdtempSync(path.join(tmpdir(), "blog-images-")), "post");

  it("saves each image as WebP, no wider than 1600 pixels", async () => {
    const out = dir();
    const images: Record<string, Buffer> = { [ASSET]: await png(3200, 400), [OTHER]: await png(40, 30) };
    await saveAttachments(
      7,
      [
        { url: ASSET, file: "wide.webp" },
        { url: OTHER, file: "small.webp" },
      ],
      out,
      async (url) => respond(images[String(url)]),
    );

    expect(readdirSync(out).sort()).toEqual(["small.webp", "wide.webp"]);
    expect(await sharp(readFileSync(path.join(out, "wide.webp"))).metadata()).toMatchObject({
      format: "webp",
      width: 1600,
      height: 200,
    });
    expect(await sharp(readFileSync(path.join(out, "small.webp"))).metadata()).toMatchObject({ width: 40 });
  });

  it("fails with the issue and the image when it can't be fetched or read", async () => {
    const image = [{ url: ASSET, file: "desk.webp" }];
    await expect(saveAttachments(7, image, dir(), async () => respond("", 404))).rejects.toThrow(
      `Blog issue #7: the image desk.webp (${ASSET}) couldn't be fetched: 404`,
    );
    await expect(saveAttachments(7, image, dir(), async () => respond("<html>"))).rejects.toThrow(
      /desk\.webp .* isn't an image that can be read/,
    );
  });

  it("makes no folder for a post without images", async () => {
    const out = dir();
    await saveAttachments(7, [], out);
    expect(() => readdirSync(out)).toThrow();
  });
});
