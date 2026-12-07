import type { Config, Context } from "@netlify/edge-functions";
import { TENDERS } from "../../tender-meta.ts";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!
  );

function upsertMeta(html: string, attribute: "name" | "property", name: string, content: string) {
  const tag = '<meta ' + attribute + '="' + name + '" content="' + escapeHtml(content) + '">';
  const pattern = new RegExp('<meta\\s+' + attribute + '="' + name + '"[^>]*>', "i");
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace("</head>", "  " + tag + "\n</head>");
}

export default async (request: Request, context: Context) => {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/tender\/([^/]+)\/?$/);
  if (!match) return context.next();

  const id = decodeURIComponent(match[1]);
  let liveTenders: Array<{ id: string; name: string; description: string; image?: string; media?: Array<{ type: string; key: string }> }> = [];
  try {
    const apiResponse = await context.next(new Request(new URL("/api/tenders", url)));
    if (apiResponse.ok) liveTenders = await apiResponse.json();
  } catch { /* Keep static X-post metadata available if storage is not configured yet. */ }
  const tender = TENDERS.find((item) => item.id === id) ?? liveTenders.find((item) => item.id === id);
  if (!tender) return new Response("Tender not found", { status: 404 });

  const pageRequest = new Request(new URL("/", url), request);
  const originResponse = await context.next(pageRequest);
  if (!originResponse.headers.get("content-type")?.includes("text/html")) return originResponse;

  const canonical = new URL("/tender/" + encodeURIComponent(tender.id), url.origin).href;
  const title = tender.name + " — EGANIS TECH LIBRARY";
  const description = tender.description + " 無料プロンプトを掲載。";
  let html = await originResponse.text();
  html = html.replace(/<title>[\s\S]*?<\/title>/i, "<title>" + escapeHtml(title) + "</title>");
  if (!/<base\s/i.test(html)) html = html.replace("<head>", '<head>\n  <base href="/">');
  html = upsertMeta(html, "name", "description", description);
  html = upsertMeta(html, "property", "og:title", title);
  html = upsertMeta(html, "property", "og:description", description);
  html = upsertMeta(html, "property", "og:url", canonical);
  html = upsertMeta(html, "name", "twitter:title", title);
  html = upsertMeta(html, "name", "twitter:description", description);
  const mediaImage = tender.media?.find((file) => file.type === "image")?.key;
  const imagePath = tender.image || (mediaImage ? "/api/media/" + mediaImage.split("/").at(-1) : "");
  const previewImage = imagePath
    ? new URL(imagePath.startsWith("/") ? imagePath : "/" + imagePath, url.origin).href
    : "";
  if (previewImage) {
    html = upsertMeta(html, "property", "og:image", previewImage);
    html = upsertMeta(html, "name", "twitter:card", "summary_large_image");
    html = upsertMeta(html, "name", "twitter:image", previewImage);
  } else {
    html = upsertMeta(html, "name", "twitter:card", "summary");
  }
  html = html.replace("</head>", '  <link rel="canonical" href="' + escapeHtml(canonical) + '">\n</head>');

  const headers = new Headers(originResponse.headers);
  headers.set("content-type", "text/html; charset=utf-8");
  headers.set("cache-control", "public, max-age=300");
  headers.delete("content-length");
  headers.delete("content-encoding");
  headers.delete("etag");
  return new Response(html, {
    status: originResponse.status,
    statusText: originResponse.statusText,
    headers,
  });
};

export const config: Config = { path: "/tender/*" };

