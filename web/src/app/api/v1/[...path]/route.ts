import { NextRequest, NextResponse } from "next/server";
import {
  ALLOWED_PROXY_REQUEST_HEADERS,
  MAX_PROXY_BODY_BYTES,
  isValidProxyPathSegments,
} from "@/lib/proxy-security";

const STRIPPED_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "content-length",
  "content-encoding",
]);

const UPSTREAM_TIMEOUT_MS = 15_000;

function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json(
    { success: false, error: { code, message, details: [] } },
    { status },
  );
}

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  if (!isValidProxyPathSegments(path)) {
    return errorResponse(400, "INVALID_PROXY_PATH", "Path API tidak valid.");
  }

  const origin = process.env.INTERNAL_API_ORIGIN || "http://127.0.0.1:8000";
  const targetUrl = new URL(`/api/v1/${path.join("/")}`, origin);
  targetUrl.search = req.nextUrl.search;

  const headers = new Headers();
  req.headers.forEach((value, key) => {
    if (ALLOWED_PROXY_REQUEST_HEADERS.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let body: ArrayBuffer | undefined;
  if (hasBody) {
    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_PROXY_BODY_BYTES) {
      return errorResponse(413, "PAYLOAD_TOO_LARGE", "Ukuran permintaan melebihi batas 1 MB.");
    }
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_PROXY_BODY_BYTES) {
      return errorResponse(413, "PAYLOAD_TOO_LARGE", "Ukuran permintaan melebihi batas 1 MB.");
    }
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl.toString(), {
      method: req.method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return errorResponse(
      isTimeout ? 504 : 502,
      isTimeout ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNAVAILABLE",
      isTimeout
        ? "Server klinis melebihi batas waktu respons."
        : "Server API klinis tidak dapat dijangkau saat ini.",
    );
  }

  const respHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!STRIPPED_RESPONSE_HEADERS.has(lower) && lower !== "set-cookie") {
      respHeaders.append(key, value);
    }
  });

  const getSetCookie = (upstream.headers as unknown as { getSetCookie?: () => string[] })
    .getSetCookie;
  if (typeof getSetCookie === "function") {
    for (const cookie of getSetCookie.call(upstream.headers)) {
      respHeaders.append("set-cookie", cookie);
    }
  } else {
    const singleCookie = upstream.headers.get("set-cookie");
    if (singleCookie) {
      respHeaders.append("set-cookie", singleCookie);
    }
  }

  if (upstream.status === 204 || upstream.status === 304) {
    return new NextResponse(null, { status: upstream.status, headers: respHeaders });
  }

  const respBuffer = await upstream.arrayBuffer();
  return new NextResponse(respBuffer, {
    status: upstream.status,
    headers: respHeaders,
  });
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
