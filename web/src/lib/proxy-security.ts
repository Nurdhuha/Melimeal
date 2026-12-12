export const MAX_PROXY_BODY_BYTES = 1024 * 1024; // 1 MiB

export const ALLOWED_PROXY_REQUEST_HEADERS = new Set([
  "accept",
  "accept-language",
  "authorization",
  "content-type",
  "cookie",
]);

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9_-]+$/;

export function isValidProxyPathSegments(segments: string[]): boolean {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 8) {
    return false;
  }
  return segments.every((seg) => SAFE_SEGMENT_RE.test(seg));
}
