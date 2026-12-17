import { NextResponse } from "next/server";
import { accessToken, ACCESS_TOKEN_COOKIE, currentSession } from "@/lib/auth-server";
import { nimbusApi } from "@/lib/upstream-api";

export async function GET() {
  const session = await currentSession();
  if (session) return NextResponse.json({ metadata: session });
  const response = NextResponse.json({ metadata: null }, { status: 401 });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  return response;
}

export async function DELETE() {
  const token = await accessToken();
  if (token) {
    await nimbusApi(token).send("/auth/logout", { method: "POST" }).catch(() => undefined);
  }
  const response = NextResponse.json({ metadata: true });
  response.cookies.delete(ACCESS_TOKEN_COOKIE);
  return response;
}
