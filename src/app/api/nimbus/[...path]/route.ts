import { accessToken } from "@/lib/auth-server";
import { translateRequest } from "@/lib/i18n";
import { proxy } from "@/lib/proxy";
import { nimbusApi } from "@/lib/upstream-api";

async function handler(request: Request, ctx: RouteContext<"/api/nimbus/[...path]">) {
  const { path } = await ctx.params;
  const token = await accessToken();
  if (!token) return Response.json({ statusCode: 401, metadata: null, error: { code: "UNAUTHORIZED", message: translateRequest(request, "error.unauthorized") } }, { status: 401 });
  return proxy(request, nimbusApi(token), `/${path.map(encodeURIComponent).join("/")}`);
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
