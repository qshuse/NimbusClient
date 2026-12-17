import { ApiClient, ApiClientError } from "../api-client";

export interface UserSession {
  userId: string;
  username: string;
  permissions: string[];
}

export class AuthService extends ApiClient {
  constructor() { super("/api/auth"); }

  async login(username: string, password: string) {
    await this.post<UserSession>("/login", { username, password });
    try {
      return await this.get<UserSession>("/session");
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        throw new ApiClientError("", 401, "ERR_SESSION_COOKIE");
      }
      throw error;
    }
  }

  async session(): Promise<UserSession | null> {
    try { return await this.request<UserSession>("/session"); }
    catch { return null; }
  }

  logout() { return this.delete<boolean>("/session"); }
}

export const authService = new AuthService();
