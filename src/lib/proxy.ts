import "server-only";

/** Header không được chuyển tiếp (hop-by-hop / do runtime tự đặt). */
const SKIP_REQUEST_HEADERS = new Set([
  "host", "connection", "content-length", "transfer-encoding", "keep-alive",
  "upgrade", "accept-encoding", "cookie", "origin", "referer", "authorization",
  // undici (fetch của Node) từ chối header này; curl tự thêm khi body > 1MB
  "expect",
]);

/**
 * Chuyển tiếp request sang service phía sau, stream cả body request (upload) lẫn response
 * (download file, NDJSON của LightRAG) – không buffer vào bộ nhớ.
 */
export async function proxy(request: Request, targetUrl: string, extraHeaders: Record<string, string> = {}) {
  const search = new URL(request.url).search;
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!SKIP_REQUEST_HEADERS.has(key.toLowerCase())) headers.set(key, value);
  });
  for (const [key, value] of Object.entries(extraHeaders)) headers.set(key, value);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl + search, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // bắt buộc khi body là stream
      duplex: "half",
      redirect: "manual",
      cache: "no-store",
    } as RequestInit & { duplex: "half" });
  } catch (error) {
    const origin = new URL(targetUrl).origin;
    console.error(`[proxy] ${request.method} ${targetUrl} failed:`, error);
    return Response.json(
      { statusCode: 502, metadata: null, error: { code: "ERR_UPSTREAM", message: `Không kết nối được ${origin}` } },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers(upstream.headers);
  // fetch của Node đã giải nén body -> bỏ các header mô tả body gốc
  for (const h of ["content-encoding", "transfer-encoding", "connection"]) responseHeaders.delete(h);
  if (upstream.headers.has("content-encoding")) responseHeaders.delete("content-length");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
