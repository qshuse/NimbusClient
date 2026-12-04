import { proxy } from "@/lib/proxy";

const LIGHTRAG_URL = process.env.LIGHTRAG_URL ?? "http://localhost:9621";
const LIGHTRAG_API_KEY = process.env.LIGHTRAG_API_KEY ?? "";

/** Chỉ mở những endpoint client test cần (không cho xoá/clear toàn bộ qua đây). */
const ALLOWED = new Set([
  "GET health",
  "POST documents/paginated",
  "GET documents/pipeline_status",
  "POST documents/reprocess_failed",
  "POST query",
  "POST query/stream",
]);

/** /api/rag/query/stream -> {LIGHTRAG_URL}/query/stream (+ header X-API-Key) */
async function handler(request: Request, ctx: RouteContext<"/api/rag/[...path]">) {
  const path = (await ctx.params).path.join("/");
  if (!ALLOWED.has(`${request.method} ${path}`)) {
    return Response.json({ detail: `Endpoint ${request.method} /${path} không được mở qua proxy` }, { status: 403 });
  }
  return proxy(request, `${LIGHTRAG_URL}/${path}`, LIGHTRAG_API_KEY ? { "X-API-Key": LIGHTRAG_API_KEY } : {});
}

export { handler as GET, handler as POST };
