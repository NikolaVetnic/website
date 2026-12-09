import { describe, expect, it } from "vitest";

import { parseLink, parseLinks } from "./links";

const ID = "1AbCdEfGhIjKlMnOpQrStUv-wxyz_0123";

describe("parseLink", () => {
  it("finds the id in Google Drive's file links", () => {
    for (const link of [
      `https://drive.google.com/file/d/${ID}/view?usp=sharing`,
      `https://drive.google.com/file/d/${ID}/view?usp=drive_link`,
      `https://drive.google.com/file/u/1/d/${ID}/view`,
      `https://drive.google.com/open?id=${ID}`,
      `https://drive.google.com/uc?export=view&id=${ID}`,
      `https://drive.usercontent.google.com/download?id=${ID}&export=view`,
      `https://docs.google.com/uc?id=${ID}`,
      `https://lh3.googleusercontent.com/d/${ID}`,
    ]) {
      expect(parseLink(link), link).toEqual({ kind: "drive", id: ID });
    }
  });

  it("finds the id in Google Drive's folder links", () => {
    for (const link of [
      `https://drive.google.com/drive/folders/${ID}?usp=sharing`,
      `https://drive.google.com/drive/u/0/folders/${ID}`,
      `https://drive.google.com/drive/mobile/folders/${ID}`,
    ]) {
      expect(parseLink(link), link).toEqual({ kind: "drive", id: ID });
    }
  });

  it("keeps the resource key of an older shared link", () => {
    expect(parseLink(`https://drive.google.com/drive/folders/${ID}?resourcekey=0-abc`)).toEqual({
      kind: "drive",
      id: ID,
      resourceKey: "0-abc",
    });
  });

  it("takes any other web address as a picture's", () => {
    expect(parseLink(" https://example.com/photos/cat.jpg ")).toEqual({
      kind: "url",
      url: "https://example.com/photos/cat.jpg",
    });
  });

  it("refuses what isn't a link to a picture, file or folder", () => {
    expect(parseLink("a cat")).toBeNull();
    expect(parseLink("javascript:alert(1)")).toBeNull();
    expect(parseLink("file:///Users/me/cat.jpg")).toBeNull();
    expect(parseLink("https://drive.google.com/drive/my-drive")).toBeNull();
  });
});

describe("parseLinks", () => {
  it("finds every link in the text, each once", () => {
    const text = `https://drive.google.com/file/d/${ID}/view\nhttps://example.com/a.png  hello
https://drive.google.com/open?id=${ID}`;
    expect(parseLinks(text)).toEqual([
      { kind: "drive", id: ID },
      { kind: "url", url: "https://example.com/a.png" },
    ]);
  });
});
