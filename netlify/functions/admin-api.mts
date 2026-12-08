import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

type Tender = {
  id: string;
  name: string;
  description: string;
  category: "A" | "B" | "C";
  tags: string[];
  prompt: string;
  source: string;
  status: "draft" | "published";
  verificationStatus: "x-source" | "official-confirmed" | "reconstructed";
  version: number;
  tenderVersion: string;
  versions: Array<{ version: number; savedAt: string; name: string; prompt: string; status: "draft" | "published"; verificationStatus: string; tenderVersion: string }>;
  media: Array<{ key: string; type: string; name: string }>;
  coverStatus?: "missing" | "static" | "uploaded";
  createdAt: string;
  updatedAt: string;
};

const json = (body: unknown, status = 200) => Response.json(body, {
  status,
  headers: { "cache-control": "no-store" },
});
const encoder = new TextEncoder();
const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromBase64Url = (value: string) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

async function sign(payload: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
}

async function authorized(request: Request) {
  const secret = Netlify.env.get("TENDER_ADMIN_SECRET");
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!secret || !token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature || await sign(payload, secret) !== signature) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return data.exp > Date.now();
  } catch { return false; }
}

function validTender(value: any): value is Omit<Tender, "version" | "versions" | "media" | "createdAt" | "updatedAt"> {
  return value && typeof value.id === "string" && /^[a-z0-9-]{3,80}$/.test(value.id)
    && typeof value.name === "string" && value.name.trim().length > 0 && value.name.length <= 120
    && typeof value.tenderVersion === "string" && value.tenderVersion.length <= 40
    && typeof value.description === "string" && value.description.length <= 500
    && ["A", "B", "C"].includes(value.category)
    && Array.isArray(value.tags) && value.tags.length <= 30 && value.tags.every((tag: unknown) => typeof tag === "string" && tag.length <= 40)
    && typeof value.prompt === "string" && value.prompt.length > 0 && value.prompt.length <= 100000
    && typeof value.source === "string" && value.source.length <= 1000
    && ["draft", "published"].includes(value.status)
    && ["x-source", "official-confirmed", "reconstructed"].includes(value.verificationStatus);
}

const safeName = (value: string) => value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "upload";
const allowedMime = new Map([
  ["image/jpeg", ".jpg"], ["image/png", ".png"], ["image/webp", ".webp"], ["image/gif", ".gif"], ["image/avif", ".avif"],
  ["video/mp4", ".mp4"], ["video/webm", ".webm"],
]);

export default async (request: Request) => {
  const url = new URL(request.url);
  const path = decodeURIComponent(url.pathname);
  const tenders = getStore({ name: "aina-tenders", consistency: "strong" });
  const assets = getStore({ name: "aina-tender-assets", consistency: "strong" });

  if (path === "/api/admin/login" && request.method === "POST") {
    const password = Netlify.env.get("TENDER_ADMIN_PASSWORD");
    const secret = Netlify.env.get("TENDER_ADMIN_SECRET");
    if (!password || !secret) return json({ error: "管理者認証の環境変数が未設定です。Netlifyで設定して再デプロイしてください。" }, 503);
    const input = await request.json().catch(() => ({}));
    const supplied = typeof input.password === "string" ? input.password : "";
    const a = encoder.encode(supplied), b = encoder.encode(password);
    let mismatch = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++) mismatch |= (a[i] ?? 0) ^ (b[i] ?? 0);
    if (mismatch !== 0) return json({ error: "パスワードが違います。" }, 401);
    const payload = toBase64Url(encoder.encode(JSON.stringify({ exp: Date.now() + 12 * 60 * 60 * 1000 })));
    return json({ token: payload + "." + await sign(payload, secret), expiresIn: 43200 });
  }

  const mediaMatch = path.match(/^\/api\/media\/([a-f0-9-]{36})$/i);
  if (mediaMatch && request.method === "GET") {
    const key = "media/" + mediaMatch[1];
    const recordList = (await tenders.list({ prefix: "tenders/" })).blobs;
    let isPublic = false;
    const assetMeta = await assets.getMetadata(key);
    if (!assetMeta) return json({ error: "Not found" }, 404);
    const tenderId = String(assetMeta.metadata.tenderId || "");
    const item = tenderId ? await tenders.get("tenders/" + tenderId, { type: "json" }) as Tender | null : null;
    if (item?.status === "published" && item.media.some(file => file.key === key)) isPublic = true;
    if (!isPublic && !(await authorized(request))) return json({ error: "Not found" }, 404);
    if (!isPublic && item?.id !== tenderId) return json({ error: "Not found" }, 404);
    if (!isPublic && !item) return json({ error: "Not found" }, 404);
    /* Draft media stays behind the same admin token gate. */
    const file = await assets.getWithMetadata(key, { type: "arrayBuffer" });
    if (!file) return json({ error: "Not found" }, 404);
    return new Response(file.data, { headers: { "content-type": String(file.metadata.contentType || "application/octet-stream"), "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
  }

  if (path === "/api/tenders" && request.method === "GET") {
    const isAdmin = await authorized(request);
    const entries = (await tenders.list({ prefix: "tenders/" })).blobs;
    const result: Tender[] = [];
    for (const entry of entries) {
      const item = await tenders.get(entry.key, { type: "json" }) as Tender | null;
      if (item && (isAdmin || item.status === "published")) result.push(item);
    }
    return json(result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  }

  if (!(await authorized(request))) return json({ error: "管理者としてログインしてください。" }, 401);

  if (path === "/api/admin/import-static" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!Array.isArray(body?.items)) return json({ error: "収録データが見つかりません。" }, 400);
    let imported = 0, skipped = 0;
    for (const source of body.items) {
      const id = String(source?.id || "");
      const item = {
        id, name: String(source?.name || ""), description: String(source?.description || ""),
        category: source?.category, tenderVersion: String(source?.version || "unspecified"), tags: Array.isArray(source?.tags) ? source.tags : [],
        prompt: String(source?.prompt || ""), source: String(source?.source || ""),
        status: "published", verificationStatus: source?.verificationStatus === "official-confirmed" ? "official-confirmed" : "x-source",
      };
      if (!validTender(item) || !item.source.startsWith("https://x.com/")) { skipped++; continue; }
      const now = new Date().toISOString();
      const record: Tender = { ...item, coverStatus: source?.image ? "static" : "missing", version: 1, versions: [{ version: 1, savedAt: now, name: item.name, prompt: item.prompt, status: item.status, verificationStatus: item.verificationStatus, tenderVersion: item.tenderVersion }], media: [], createdAt: now, updatedAt: now };
      const result = await tenders.setJSON("tenders/" + id, record, { onlyIfNew: true });
      result.modified ? imported++ : skipped++;
    }
    return json({ imported, skipped });
  }

  if (path === "/api/media" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!body || typeof body.id !== "string" || !/^[a-z0-9-]{3,80}$/.test(body.id) || typeof body.dataUrl !== "string" || typeof body.name !== "string") return json({ error: "アップロード内容が不正です。" }, 400);
    const record = await tenders.get("tenders/" + body.id, { type: "json" }) as Tender | null;
    if (!record) return json({ error: "登録済みテンダーが見つかりません。先に下書きを保存してください。" }, 404);
    const match = body.dataUrl.match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match || !allowedMime.has(match[1])) return json({ error: "対応形式はJPEG・PNG・WebP・GIF・AVIF・MP4・WebMです。" }, 415);
    const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
    if (!bytes.length || bytes.length > 4 * 1024 * 1024) return json({ error: "ファイルは4MB以下にしてください。" }, 413);
    const key = "media/" + crypto.randomUUID();
    await assets.set(key, bytes, { metadata: { contentType: match[1], fileName: safeName(body.name), tenderId: body.id } });
    const updated = { ...record, coverStatus: "uploaded" as const, media: [...record.media, { key, type: match[1].startsWith("video/") ? "video" : "image", name: safeName(body.name) }], version: record.version + 1, updatedAt: new Date().toISOString() };
    updated.versions = [...record.versions, { version: updated.version, savedAt: updated.updatedAt, name: updated.name, prompt: updated.prompt, status: updated.status, verificationStatus: updated.verificationStatus, tenderVersion: updated.tenderVersion }].slice(-30);
    await tenders.setJSON("tenders/" + body.id, updated);
    return json(updated, 201);
  }

  if (path === "/api/tenders" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    if (!validTender(body)) return json({ error: "入力内容を確認してください。" }, 400);
    if (body.status === "published" && body.verificationStatus === "reconstructed") return json({ error: "再構成プロンプトは正式版との照合が終わるまで公開できません。" }, 409);
    if (body.status === "published") return json({ error: "公開前に表紙画像または動画をアップロードしてください。" }, 409);
    if (await tenders.getMetadata("tenders/" + body.id)) return json({ error: "このIDはすでに使われています。" }, 409);
    const now = new Date().toISOString();
    const item: Tender = { ...body, name: body.name.trim(), tags: body.tags.map((tag: string) => tag.trim()).filter(Boolean), version: 1, versions: [{ version: 1, savedAt: now, name: body.name.trim(), prompt: body.prompt, status: body.status, verificationStatus: body.verificationStatus, tenderVersion: body.tenderVersion }], media: [], createdAt: now, updatedAt: now };
    await tenders.setJSON("tenders/" + item.id, item, { onlyIfNew: true });
    return json(item, 201);
  }

  const tenderMatch = path.match(/^\/api\/tenders\/([a-z0-9-]{3,80})$/);
  if (tenderMatch && request.method === "PUT") {
    const current = await tenders.get("tenders/" + tenderMatch[1], { type: "json" }) as Tender | null;
    if (!current) return json({ error: "テンダーが見つかりません。" }, 404);
    const body = await request.json().catch(() => null);
    if (!validTender(body) || body.id !== current.id) return json({ error: "入力内容を確認してください。" }, 400);
    if (body.status === "published" && body.verificationStatus === "reconstructed") return json({ error: "再構成プロンプトは正式版との照合が終わるまで公開できません。" }, 409);
    if (body.status === "published" && current.coverStatus === "missing" && !current.media.length) return json({ error: "公開前に表紙画像または動画をアップロードしてください。" }, 409);
    const now = new Date().toISOString();
    const changed = JSON.stringify([current.name, current.description, current.category, current.tags, current.prompt, current.source, current.status, current.verificationStatus, current.tenderVersion]) !== JSON.stringify([body.name.trim(), body.description, body.category, body.tags, body.prompt, body.source, body.status, body.verificationStatus, body.tenderVersion]);
    const version = changed ? current.version + 1 : current.version;
    const updated: Tender = { ...current, ...body, name: body.name.trim(), tags: body.tags.map((tag: string) => tag.trim()).filter(Boolean), version, updatedAt: now, versions: changed ? [...current.versions, { version, savedAt: now, name: body.name.trim(), prompt: body.prompt, status: body.status, verificationStatus: body.verificationStatus, tenderVersion: body.tenderVersion }].slice(-30) : current.versions };
    await tenders.setJSON("tenders/" + updated.id, updated);
    return json(updated);
  }

  return json({ error: "Not found" }, 404);
};

export const config: Config = {
  path: "/api/*",
  rateLimit: { action: "rate_limit", aggregateBy: "ip", windowSize: 60, windowLimit: 60 },
};
