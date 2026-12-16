import { ApiClient } from "../api-client";

export interface ManagedUser {
  id: string;
  username: string;
  isActive: boolean;
  roles: string[];
}

export class UserService extends ApiClient {
  constructor() { super("/api/nimbus/users"); }

  users() { return this.get<ManagedUser[]>(""); }
  createUser(input: { username: string; password: string; roleIds: string[] }) { return this.post<ManagedUser>("", input); }
  replaceUserRoles(userId: string, roleIds: string[]) { return this.put<ManagedUser>(`/${encodeURIComponent(userId)}/roles`, { roleIds }); }
}

export const userService = new UserService();
