import {
  DriveError,
  downloadDriveFile,
  getDriveItem,
  getDriveKey,
  isFolder,
  listDriveFolder,
  type DriveItem,
} from "./drive";
import type { Size } from "./geometry";
import type { CanvasLink } from "./links";

export type LoadedPicture = { url: string; name: string; size: Size };

// What reading gave: the pictures, how many files or links couldn't be shown as one, and anything else to say.
export type ReadResult = { pictures: LoadedPicture[]; failed: number; notes: string[] };

// Reads files from the visitor's computer as pictures, in the browser only: each becomes an object URL, decoded to
// learn its size. A file the browser can't show as a picture is left out and counted.
export async function readPictures(files: File[]): Promise<ReadResult> {
  const results = await Promise.all(files.map(readPicture));
  const pictures = results.filter((result): result is LoadedPicture => result !== null);
  return { pictures, failed: results.length - pictures.length, notes: [] };
}

async function readPicture(file: File): Promise<LoadedPicture | null> {
  if (file.type && !file.type.startsWith("image/")) {
    return null;
  }

  const url = URL.createObjectURL(file);
  const size = await decode(url);
  if (!size) {
    URL.revokeObjectURL(url);
    return null;
  }
  return { url, name: file.name, size };
}

// A picture's size, or null if the browser can't show it.
async function decode(url: string, referrerPolicy = ""): Promise<Size | null> {
  const image = new Image();
  image.referrerPolicy = referrerPolicy;
  image.src = url;
  try {
    await image.decode();
  } catch {
    return null;
  }
  // An SVG without a size of its own has none to give.
  return { width: image.naturalWidth || 300, height: image.naturalHeight || 300 };
}

// A picture at an address of its own, shown from there: the browser fetches it, without saying which page asks.
async function readAddress(url: string): Promise<LoadedPicture | null> {
  const size = await decode(url, "no-referrer");
  if (!size) return null;
  const name =
    decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "") || new URL(url).hostname;
  return { url, name, size };
}

// Runs `task` on every item, at most `limit` at a time, keeping their order.
async function mapLimited<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function getMessage(error: unknown): string {
  return error instanceof DriveError ? error.message : "Google Drive couldn't be read.";
}

// Reads the pictures that links point to: a Drive file, every picture in a Drive folder, or a picture's address.
// Drive files are downloaded into the browser, four at a time; `onProgress` hears how many are done.
export async function readLinks(
  links: CanvasLink[],
  onProgress: (done: number, total: number) => void,
): Promise<ReadResult> {
  const key = getDriveKey();
  const notes: string[] = [];
  const addresses = links.flatMap((link) => (link.kind === "url" ? [link.url] : []));
  const driveLinks = links.flatMap((link) => (link.kind === "drive" ? [link] : []));

  const items: DriveItem[] = [];
  if (driveLinks.length > 0 && !key) {
    notes.push("Google Drive links aren't set up on this site yet.");
  } else {
    for (const link of driveLinks) {
      try {
        const item = await getDriveItem(link, key);
        if (!isFolder(item)) {
          items.push(item);
          continue;
        }
        const folder = await listDriveFolder(item, key);
        items.push(...folder.items);
        if (folder.total === 0) {
          notes.push(`“${item.name}” has no pictures.`);
        } else if (folder.total > folder.items.length) {
          notes.push(
            `Only the first ${folder.items.length} of the ${folder.total} pictures in “${item.name}” were added.`,
          );
        }
      } catch (error) {
        notes.push(getMessage(error));
      }
    }
  }

  const total = items.length + addresses.length;
  let done = 0;
  const tick = () => onProgress(++done, total);
  onProgress(0, total);

  let failed = 0;
  const files = await mapLimited(items, 4, async (item) => {
    try {
      return await downloadDriveFile(item, key);
    } catch (error) {
      // A picture in a folder that's gone is only counted; anything else (Drive refusing, a lost connection) is said.
      failed++;
      if (!(error instanceof DriveError && error.status === 404)) notes.push(getMessage(error));
      return null;
    } finally {
      tick();
    }
  });
  const fromDrive = await readPictures(files.filter((file): file is File => file !== null));
  const fromAddresses = await Promise.all(
    addresses.map(async (url) => {
      const picture = await readAddress(url);
      tick();
      return picture;
    }),
  );
  const pictures = [...fromDrive.pictures, ...fromAddresses.filter((entry): entry is LoadedPicture => entry !== null)];

  return {
    pictures,
    failed: failed + fromDrive.failed + fromAddresses.filter((entry) => entry === null).length,
    notes: [...new Set(notes)],
  };
}

// The files a drop or a paste carries.
export function getFiles(data: DataTransfer | null): File[] {
  return data ? Array.from(data.files) : [];
}

// Whether a drag carries files or links (what they are can only be read when it's dropped).
export function canTake(data: DataTransfer | null): boolean {
  const types = data ? Array.from(data.types) : [];
  return types.includes("Files") || types.includes("text/uri-list");
}
