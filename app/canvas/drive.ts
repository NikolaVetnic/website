// Google Drive, through its API (v3) and the site's API key, which only reaches what is shared with "Anyone with the
// link". The visitor's browser asks Google directly; nothing passes through the site.

const API = "https://www.googleapis.com/drive/v3/files";

const FOLDER = "application/vnd.google-apps.folder";

// The most pictures a folder adds at once.
export const FOLDER_LIMIT = 100;

export type DriveItem = { id: string; name: string; mimeType: string; resourceKey?: string };

// What went wrong, in words for the visitor, and Drive's status code, if it answered.
export class DriveError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

// The site's key, given to the build (VITE_GOOGLE_API_KEY); empty where it isn't set up.
export function getDriveKey(): string {
  return import.meta.env.VITE_GOOGLE_API_KEY ?? "";
}

// Files shared by link before 2021 need their resource key, sent in a header.
function getHeaders(items: { id: string; resourceKey?: string }[]): HeadersInit {
  const keys = items.filter((item) => item.resourceKey).map((item) => `${item.id}/${item.resourceKey}`);
  return keys.length > 0 ? { "X-Goog-Drive-Resource-Keys": keys.join(",") } : {};
}

async function request(
  path: string,
  params: Record<string, string>,
  key: string,
  items: { id: string; resourceKey?: string }[],
): Promise<Response> {
  const url = new URL(`${API}${path}`);
  for (const [name, value] of Object.entries({ ...params, supportsAllDrives: "true", key })) {
    url.searchParams.set(name, value);
  }

  let response: Response;
  try {
    response = await fetch(url, { headers: getHeaders(items) });
  } catch {
    throw new DriveError("Google Drive couldn't be reached.");
  }
  if (response.ok) {
    return response;
  }
  // Drive answers 404 for what exists but isn't shared, too.
  if (response.status === 404) {
    throw new DriveError("Google Drive can't find it. Is it shared with “Anyone with the link”?", 404);
  }
  const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  throw new DriveError(`Google Drive refused: ${body?.error?.message ?? `error ${response.status}`}.`, response.status);
}

// What a link points to: its name and type, which tell a folder from a file.
export async function getDriveItem(link: { id: string; resourceKey?: string }, key: string): Promise<DriveItem> {
  const response = await request(`/${link.id}`, { fields: "id,name,mimeType,resourceKey" }, key, [link]);
  return (await response.json()) as DriveItem;
}

export function isFolder(item: DriveItem): boolean {
  return item.mimeType === FOLDER;
}

// The pictures in a folder (not in its folders), by name, at most FOLDER_LIMIT, and how many there are in all.
export async function listDriveFolder(folder: DriveItem, key: string): Promise<{ items: DriveItem[]; total: number }> {
  const items: DriveItem[] = [];
  let pageToken = "";
  do {
    const response = await request(
      "",
      {
        q: `'${folder.id}' in parents and trashed = false and mimeType contains 'image/'`,
        fields: "nextPageToken,files(id,name,mimeType,resourceKey)",
        orderBy: "name",
        pageSize: "1000",
        includeItemsFromAllDrives: "true",
        ...(pageToken ? { pageToken } : {}),
      },
      key,
      [folder],
    );
    const page = (await response.json()) as { files?: DriveItem[]; nextPageToken?: string };
    items.push(...(page.files ?? []));
    pageToken = page.nextPageToken ?? "";
  } while (pageToken);

  return { items: items.slice(0, FOLDER_LIMIT), total: items.length };
}

// A file's contents, as a file in the browser.
export async function downloadDriveFile(item: DriveItem, key: string): Promise<File> {
  const response = await request(`/${item.id}`, { alt: "media" }, key, [item]);
  return new File([await response.blob()], item.name, { type: item.mimeType });
}
