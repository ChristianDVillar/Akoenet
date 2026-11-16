/**
 * DB may contain dev MinIO URLs (http://localhost:9000/bucket/key). Rewrite to API-relative
 * /uploads/:key so HTTPS clients never load mixed http://localhost from production.
 */
function sanitizeMediaUrl(url) {
  if (url == null || typeof url !== "string") return url;
  const s = url.trim();
  if (!s.startsWith("http")) return url;
  try {
    const u = new URL(s);
    const h = u.hostname.toLowerCase();
    if (h !== "localhost" && h !== "127.0.0.1" && h !== "[::1]") return url;
    const segments = u.pathname.split("/").filter(Boolean);
    const key = segments[segments.length - 1];
    if (!key || !/^[a-zA-Z0-9._-]+$/.test(key)) return url;
    return `/uploads/${encodeURIComponent(key)}`;
  } catch {
    return url;
  }
}

function sanitizeUserMediaFields(row) {
  if (!row || typeof row !== "object") return row;
  const out = { ...row };
  if (out.avatar_url != null) out.avatar_url = sanitizeMediaUrl(out.avatar_url);
  if (out.banner_url != null) out.banner_url = sanitizeMediaUrl(out.banner_url);
  return out;
}

/** For messages, emojis, etc. */
function sanitizeImageUrlField(row) {
  if (!row || typeof row !== "object") return row;
  const out = { ...row };
  if (out.image_url != null) out.image_url = sanitizeMediaUrl(out.image_url);
  return out;
}

/**
 * Solo URLs de subida propia (`/uploads/...`). Evita que un token robado pegue imágenes externas arbitrarias.
 * @returns {string|null} URL normalizada, o null si no es de confianza
 */
function assertTrustedUploadImageUrl(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const rewritten = sanitizeMediaUrl(s);
  const candidate = typeof rewritten === "string" ? rewritten.trim() : "";
  if (!candidate) return null;
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/i.test(candidate)) {
    return candidate;
  }
  try {
    const u = new URL(candidate);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const path = u.pathname || "";
    if (!/^\/uploads\/[a-zA-Z0-9._-]+$/i.test(path)) return null;
    return path;
  } catch {
    return null;
  }
}

module.exports = {
  sanitizeMediaUrl,
  sanitizeUserMediaFields,
  sanitizeImageUrlField,
  assertTrustedUploadImageUrl,
};
