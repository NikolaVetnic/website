import { SITE_DESCRIPTION, SITE_NAME, getPageMeta } from "~/meta";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () =>
  getPageMeta({
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    path: "/",
  });

// The layout route draws the page; this route only gives it its meta tags.
export default function Home() {
  return null;
}
