import "server-only";
import type { ApiClient } from "./api-client";
import { translateRequest } from "./i18n";

const SKIP_REQUEST_HEADERS = new Set([
  "host", "connection", "content-length", "transfer-encoding", "keep-alive",
  "upgrade", "accept-encoding", "cookie", "origin", "referer", "authorization", "x-api-key",
  "expect",
]);

export async function proxy(request: Request, client: ApiClient, path: string) {
  const search = new URL(request.url).search;
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!SKIP_REQUEST_HEADERS.has(key.toLowerCase())) headers.set(key, value);
  });

  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await client.send(path + search, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      duplex: "half",
      redirect: "manual",
    });
  } catch (error) {
    const targetUrl = client.url(path);
    console.error(`[proxy] ${request.method} ${targetUrl} failed:`, error);
    return Response.json(
      { statusCode: 502, metadata: null, error: { code: "ERR_UPSTREAM", message: translateRequest(request, "error.upstream") } },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers(upstream.headers);
  for (const h of ["content-encoding", "transfer-encoding", "connection"]) responseHeaders.delete(h);
  if (upstream.headers.has("content-encoding")) responseHeaders.delete("content-length");

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
