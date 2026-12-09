import type { Size } from "./geometry";

export type LoadedPicture = { url: string; name: string; size: Size };

// Reads files from the visitor's computer as pictures, in the browser only: each becomes an object URL, decoded to
// learn its size. A file the browser can't show as a picture is left out and counted.
export async function readPictures(files: File[]): Promise<{ pictures: LoadedPicture[]; failed: number }> {
  const results = await Promise.all(files.map(readPicture));
  const pictures = results.filter((result): result is LoadedPicture => result !== null);
  return { pictures, failed: results.length - pictures.length };
}

async function readPicture(file: File): Promise<LoadedPicture | null> {
  if (file.type && !file.type.startsWith("image/")) {
    return null;
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }

  // An SVG without a size of its own has none to give.
  const width = image.naturalWidth || 300;
  const height = image.naturalHeight || 300;
  return { url, name: file.name, size: { width, height } };
}

// The files a drop or a paste carries.
export function getFiles(data: DataTransfer | null): File[] {
  return data ? Array.from(data.files) : [];
}

// Whether a drag carries files (its files can only be read when it's dropped).
export function hasFiles(data: DataTransfer | null): boolean {
  return Boolean(data && Array.from(data.types).includes("Files"));
}
