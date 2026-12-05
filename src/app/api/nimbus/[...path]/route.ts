import { cookies } from "next/headers";
import { proxy } from "@/lib/proxy";

const NIMBUS_API_URL = process.env.NIMBUS_API_URL ?? "http://localhost:5112";

/** /api/nimbus/files/... -> {NIMBUS_API_URL}/api/files/... */
async function handler(request: Request, ctx: RouteContext<"/api/nimbus/[...path]">) {
  const { path } = await ctx.params;
  const token = (await cookies()).get("nimbus_access_token")?.value;
  if (!token) return Response.json({ statusCode: 401, metadata: null, error: { code: "UNAUTHORIZED", message: "Vui lòng đăng nhập" } }, { status: 401 });
  return proxy(request, `${NIMBUS_API_URL}/api/${path.map(encodeURIComponent).join("/")}`, { Authorization: `Bearer ${token}` });
}

export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
