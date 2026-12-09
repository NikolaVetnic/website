import { afterEach, describe, expect, it, vi } from "vitest";

import { DriveError, FOLDER_LIMIT, downloadDriveFile, getDriveItem, isFolder, listDriveFolder } from "./drive";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function stubFetch(answer: (url: URL, init?: RequestInit) => Response) {
  const fetch = vi.fn((input: URL, init?: RequestInit) => Promise.resolve(answer(new URL(input), init)));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getDriveItem", () => {
  it("asks for the item with the key and tells a folder from a file", async () => {
    const fetch = stubFetch(() => json({ id: "f", name: "Trip", mimeType: "application/vnd.google-apps.folder" }));
    const item = await getDriveItem({ id: "f" }, "KEY");
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.pathname).toBe("/drive/v3/files/f");
    expect(url.searchParams.get("key")).toBe("KEY");
    expect(isFolder(item)).toBe(true);
  });

  it("sends an older link's resource key", async () => {
    const fetch = stubFetch(() => json({ id: "f", name: "a.jpg", mimeType: "image/jpeg" }));
    await getDriveItem({ id: "f", resourceKey: "0-abc" }, "KEY");
    expect(fetch.mock.calls[0][1]?.headers).toEqual({ "X-Goog-Drive-Resource-Keys": "f/0-abc" });
  });

  it("says when the item isn't shared, or what Drive refused", async () => {
    stubFetch(() => json({ error: { message: "File not found" } }, 404));
    await expect(getDriveItem({ id: "f" }, "KEY")).rejects.toThrow(/Anyone with the link/);

    stubFetch(() => json({ error: { message: "Requests from this referer are blocked" } }, 403));
    await expect(getDriveItem({ id: "f" }, "KEY")).rejects.toThrow(
      "Google Drive refused: Requests from this referer are blocked.",
    );
  });

  it("says when Drive can't be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(getDriveItem({ id: "f" }, "KEY")).rejects.toBeInstanceOf(DriveError);
  });
});

describe("listDriveFolder", () => {
  const folder = { id: "folder", name: "Trip", mimeType: "application/vnd.google-apps.folder" };
  const picture = (index: number) => ({ id: `p${index}`, name: `${index}.jpg`, mimeType: "image/jpeg" });

  it("asks for the pictures in the folder, page after page", async () => {
    const fetch = stubFetch((url) =>
      url.searchParams.get("pageToken")
        ? json({ files: [picture(2)] })
        : json({ files: [picture(1)], nextPageToken: "next" }),
    );
    const { items, total } = await listDriveFolder(folder, "KEY");
    expect(items.map((item) => item.id)).toEqual(["p1", "p2"]);
    expect(total).toBe(2);
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("q")).toBe(
      "'folder' in parents and trashed = false and mimeType contains 'image/'",
    );
  });

  it("gives at most FOLDER_LIMIT, and how many there are", async () => {
    stubFetch(() => json({ files: Array.from({ length: FOLDER_LIMIT + 5 }, (_, index) => picture(index)) }));
    const { items, total } = await listDriveFolder(folder, "KEY");
    expect(items).toHaveLength(FOLDER_LIMIT);
    expect(total).toBe(FOLDER_LIMIT + 5);
  });
});

describe("downloadDriveFile", () => {
  it("gives the file's contents as a file with its name and type", async () => {
    const fetch = stubFetch(() => new Response(new Blob(["pixels"], { type: "image/png" })));
    const file = await downloadDriveFile({ id: "p", name: "cat.png", mimeType: "image/png" }, "KEY");
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get("alt")).toBe("media");
    expect(file.name).toBe("cat.png");
    expect(file.type).toBe("image/png");
    expect(await file.text()).toBe("pixels");
  });
});
