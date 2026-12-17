import { NextResponse } from "next/server";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth-server";
import { translateRequest } from "@/lib/i18n";
import { nimbusApi } from "@/lib/upstream-api";

export async function POST(request: Request) {
  const credentials = await request.json();
  const upstream = await nimbusApi().send("/auth/login", { method: "POST", json: credentials });
  const result = await upstream.json().catch(() => null);
  if (!upstream.ok || !result?.metadata?.accessToken) {
    const error = { code: "ERR_LOGIN", message: translateRequest(request, "error.login") };
    return NextResponse.json({ ...result, error: result?.error ?? error }, { status: upstream.ok ? 502 : upstream.status });
  }

  const token = result.metadata.accessToken as string;
  const sessionResponse = await nimbusApi(token).send("/auth/me");
  const session = await sessionResponse.json().catch(() => null);
  if (!sessionResponse.ok || !session?.metadata) {
    const error = { code: "ERR_ACCOUNT_SESSION", message: translateRequest(request, "error.session") };
    return NextResponse.json({ ...session, error: session?.error ?? error }, { status: sessionResponse.ok ? 502 : sessionResponse.status });
  }

  const response = NextResponse.json(session);
  const expires = new Date(result.metadata.expiresAtUtc);
  const isHttps = new URL(request.url).protocol === "https:"
    || request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  const secure = isHttps || (process.env.NODE_ENV === "production" && process.env.NIMBUS_ALLOW_HTTP_COOKIES !== "true");
  response.cookies.set(ACCESS_TOKEN_COOKIE, token, { httpOnly: true, sameSite: "lax", secure, expires, path: "/" });
  return response;
}
