export type PublicRoute =
  | { kind: "home" }
  | { kind: "resume" }
  | { kind: "admin" }
  | { kind: "adminV2" }
  | { kind: "adminV2Preview" }
  | { kind: "masarCustomPreview" }
  | { kind: "caseStudy"; slug: string }
  | { kind: "notFound" };

/** Pure public-route matcher, kept separate from rendering for smoke coverage. */
export function matchPublicRoute(path: string): PublicRoute {
  if (path === "/") return { kind: "home" };
  if (path === "/resume") return { kind: "resume" };
  if (path === "/admin") return { kind: "admin" };
  if (path === "/admin-v2") return { kind: "adminV2" };
  if (path === "/admin-v2-preview") return { kind: "adminV2Preview" };
  if (path === "/masar-custom-preview") return { kind: "masarCustomPreview" };

  const match = path.match(/^\/work\/([\w-]+)$/);
  return match ? { kind: "caseStudy", slug: match[1] } : { kind: "notFound" };
}
