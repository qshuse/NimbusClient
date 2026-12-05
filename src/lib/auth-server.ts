import "server-only";
import { cookies } from "next/headers";

const API_URL = process.env.NIMBUS_API_URL ?? "http://localhost:5112";

export async function currentSession(token?: string) {
  const accessToken = token ?? (await cookies()).get("nimbus_access_token")?.value;
  if (!accessToken) return null;
  const response = await fetch(`${API_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const body = await response.json();
  return body?.metadata ?? null;
}

export { API_URL };
