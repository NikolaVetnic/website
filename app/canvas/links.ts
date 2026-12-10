// Links the Canvas takes, pasted, dropped or typed: a Google Drive file or folder, or any picture's address.
export type CanvasLink = { kind: "drive"; id: string; resourceKey?: string } | { kind: "url"; url: string };

const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com", "drive.usercontent.google.com"]);

const DRIVE_ID = /^[\w-]{10,}$/;

// The id in a Drive link's path: `/file/d/<id>/view`, `/drive/folders/<id>`, `/drive/u/0/folders/<id>`, and
// `lh3.googleusercontent.com/d/<id>`.
const DRIVE_PATH = /\/(?:file\/d|folders|d)\/([\w-]+)/;

// One link, or null for text that isn't one (or a Drive link to no file or folder, such as the Drive's own page).
export function parseLink(text: string): CanvasLink | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const isDrive = DRIVE_HOSTS.has(url.hostname);
  const isDrivePicture = url.hostname === "lh3.googleusercontent.com" && url.pathname.startsWith("/d/");
  if (!isDrive && !isDrivePicture) {
    return { kind: "url", url: url.href };
  }

  // `open?id=` and `uc?id=` give it as a parameter; older shared files need their resource key too.
  const id = url.pathname.match(DRIVE_PATH)?.[1] ?? url.searchParams.get("id");
  if (!id || !DRIVE_ID.test(id)) {
    return null;
  }
  const resourceKey = url.searchParams.get("resourcekey");
  return resourceKey ? { kind: "drive", id, resourceKey } : { kind: "drive", id };
}

// Every link in a piece of text (one per line or space apart), each once.
export function parseLinks(text: string): CanvasLink[] {
  const links = text
    .split(/\s+/)
    .map(parseLink)
    .filter((link): link is CanvasLink => link !== null);
  const seen = new Set<string>();
  return links.filter((link) => {
    const key = link.kind === "drive" ? `drive:${link.id}` : link.url;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The links a drop carries: a `text/uri-list` has one per line, and lines starting with # are comments.
export function getDroppedLinks(data: DataTransfer | null): CanvasLink[] {
  const list = data?.getData("text/uri-list") ?? "";
  return parseLinks(
    list
      .split(/\r?\n/)
      .filter((line) => !line.startsWith("#"))
      .join("\n"),
  );
}
