import { NextResponse } from "next/server";
import { API_URL } from "@/lib/auth-server";

export async function POST(request: Request) {
  const credentials = await request.json();
  const upstream = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials), cache: "no-store",
  });
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok || !result?.metadata?.accessToken) return NextResponse.json(result ?? { error: { message: "Đăng nhập thất bại" } }, { status: upstream.status || 502 });

  const token = result.metadata.accessToken as string;
  const sessionResponse = await fetch(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  const session = await sessionResponse.json().catch(() => null);
  if (!sessionResponse.ok || !session?.metadata) return NextResponse.json(session ?? { error: { message: "Không thể tải quyền tài khoản" } }, { status: sessionResponse.status || 502 });

  const response = NextResponse.json(session);
  const expires = new Date(result.metadata.expiresAtUtc);
  const isHttps = new URL(request.url).protocol === "https:"
    || request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  const secure = isHttps || (process.env.NODE_ENV === "production" && process.env.NIMBUS_ALLOW_HTTP_COOKIES !== "true");
  response.cookies.set("nimbus_access_token", token, { httpOnly: true, sameSite: "lax", secure, expires, path: "/" });
  return response;
}
