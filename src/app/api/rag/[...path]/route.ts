import { proxy } from "@/lib/proxy";
import { currentSession } from "@/lib/auth-server";
import { translateRequest } from "@/lib/i18n";
import { ragApi } from "@/lib/upstream-api";

const ALLOWED = new Set([
  "GET health",
  "POST documents/paginated",
  "GET documents/pipeline_status",
  "POST documents/reprocess_failed",
]);

async function handler(request: Request, ctx: RouteContext<"/api/rag/[...path]">) {
  const path = (await ctx.params).path.join("/");
  if (!ALLOWED.has(`${request.method} ${path}`)) {
    const message = translateRequest(request, "error.route");
    return Response.json({ detail: message, error: { code: "ERR_ROUTE", message } }, { status: 403 });
  }
  const session = await currentSession();
  const permissions = session?.permissions;
  const required = request.method === "POST" && path === "documents/reprocess_failed" ? "Files:Update" : "Files:Read";
  if (!permissions || (!permissions.includes("*:*") && !permissions.includes(required))) {
    return Response.json({ detail: translateRequest(request, session ? "error.forbidden" : "error.unauthorized") }, { status: session ? 403 : 401 });
  }
  return proxy(request, ragApi, `/${path}`);
}

export { handler as GET, handler as POST };
