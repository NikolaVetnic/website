import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

export type Attachment = {
  url: string;
  // The WebP file in the post's folder, `public/blog/<slug>/`.
  file: string;
};

// Where GitHub keeps files dropped into an issue. Other images are left as they are, linked where they are.
const ATTACHMENT = /^https:\/\/(?:github\.com\/user-attachments\/assets\/|user-images\.githubusercontent\.com\/)\S+$/;

// `![Alt](url "Caption")`, as Markdown writes it, and `<img alt="Alt" src="url">`, as GitHub writes a dropped image.
const MARKDOWN_IMAGE = /!\[((?:[^[\]]|\[[^\]]*\])*)\]\((\S+?)(?:\s+"([^"]*)")?\)/g;
const HTML_IMAGE = /<img\b[^>]*>/gi;
const attribute = (tag: string, name: string) =>
  new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i")
    .exec(tag)
    ?.slice(1)
    .find((value) => value !== undefined);

// Wider than a window's text needs at twice its density.
const MAX_WIDTH = 1600;

// The images attached to an issue's text, written by file name instead, as a post's own images are: one on a line of
// its own is a figure, its title the caption. Files are named after the image's alt text (GitHub fills it with the
// dropped file's name), the same image twice is one file.
export function takeAttachments(text: string, toName: (alt: string) => string): { text: string; images: Attachment[] } {
  const files = new Map<string, string>();
  const fileFor = (url: string, alt: string) => {
    let file = files.get(url);
    if (!file) {
      const name = toName(alt) || "image";
      const taken = new Set(files.values());
      file = `${name}.webp`;
      for (let n = 2; taken.has(file); n++) {
        file = `${name}-${n}.webp`;
      }
      files.set(url, file);
    }
    return file;
  };
  const image = (alt: string, file: string, title?: string) =>
    `![${alt.replace(/[[\]]/g, "")}](${file}${title ? ` "${title.replace(/"/g, "'")}"` : ""})`;

  const rewritten = text
    .replace(HTML_IMAGE, (tag) => {
      const url = attribute(tag, "src") ?? "";
      if (!ATTACHMENT.test(url)) {
        return tag;
      }
      const alt = attribute(tag, "alt") ?? "";
      return image(alt, fileFor(url, alt), attribute(tag, "title"));
    })
    .replace(MARKDOWN_IMAGE, (match, alt: string, url: string, title?: string) =>
      ATTACHMENT.test(url) ? image(alt, fileFor(url, alt), title) : match,
    );

  return { text: rewritten, images: [...files].map(([url, file]) => ({ url, file })) };
}

// Downloads each image and writes it into `dir` as WebP, no wider than MAX_WIDTH; an animated GIF stays animated.
export async function saveAttachments(
  issue: number,
  images: Attachment[],
  dir: string,
  fetchImage: typeof fetch = fetch,
): Promise<void> {
  if (images.length === 0) {
    return;
  }

  await mkdir(dir, { recursive: true });
  for (const { url, file } of images) {
    const fail = (problem: string) => new Error(`Blog issue #${issue}: the image ${file} (${url}) ${problem}`);

    const response = await fetchImage(url);
    if (!response.ok) {
      throw fail(`couldn't be fetched: ${response.status} ${response.statusText}`);
    }

    let webp: Buffer;
    try {
      webp = await sharp(Buffer.from(await response.arrayBuffer()), { animated: true })
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp()
        .toBuffer();
    } catch (error) {
      throw fail(`isn't an image that can be read: ${(error as Error).message}`);
    }
    await writeFile(path.join(dir, file), webp);
  }
}
