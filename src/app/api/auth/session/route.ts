import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth-server";
import { cookies } from "next/headers";

export async function GET() {
  const session = await currentSession();
  if (session) return NextResponse.json({ metadata: session });
  const response = NextResponse.json({ metadata: null }, { status: 401 });
  response.cookies.delete("nimbus_access_token");
  return response;
}

export async function DELETE() {
  const jar = await cookies();
  const token = jar.get("nimbus_access_token")?.value;
  if (token) {
    const { API_URL } = await import("@/lib/auth-server");
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }).catch(() => undefined);
  }
  const response = NextResponse.json({ metadata: true });
  response.cookies.delete("nimbus_access_token");
  return response;
}
