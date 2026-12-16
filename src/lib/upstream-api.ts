import "server-only";
import { ApiClient } from "./api-client";

const NIMBUS_URL = (process.env.NIMBUS_API_URL ?? "http://localhost:5112").replace(/\/+$/, "");
const LIGHTRAG_URL = process.env.LIGHTRAG_URL ?? "http://localhost:9621";
const LIGHTRAG_API_KEY = process.env.LIGHTRAG_API_KEY;

export function nimbusApi(token?: string) {
  return new ApiClient(`${NIMBUS_URL}/api`, token ? { Authorization: `Bearer ${token}` } : undefined);
}

export const ragApi = new ApiClient(LIGHTRAG_URL, LIGHTRAG_API_KEY ? { "X-API-Key": LIGHTRAG_API_KEY } : undefined);
