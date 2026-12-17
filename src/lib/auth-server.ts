import "server-only";
import { cookies } from "next/headers";
import type { UserSession } from "./services/auth-service";
import { nimbusApi } from "./upstream-api";

export const ACCESS_TOKEN_COOKIE = "nimbus_access_token";

export async function accessToken() {
  return (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
}

export async function currentSession(): Promise<UserSession | null> {
  const token = await accessToken();
  if (!token) return null;
  const response = await nimbusApi(token).send("/auth/me");
  if (!response.ok) return null;
  const body = await response.json();
  return body?.metadata ?? null;
}
