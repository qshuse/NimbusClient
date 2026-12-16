import { ApiClient } from "../api-client";

export interface ManagedRole {
  id: string;
  name: string;
  permissions: string[];
}

export interface PermissionGrant {
  function: string;
  action: string;
}

export interface PermissionCatalogItem extends PermissionGrant {
  key: string;
}

export class RoleService extends ApiClient {
  constructor() { super("/api/nimbus/roles"); }

  roles() { return this.get<ManagedRole[]>(""); }
  permissionCatalog() { return this.get<PermissionCatalogItem[]>("/permission-catalog"); }
  createRole(name: string, permissions: PermissionGrant[]) { return this.post<ManagedRole>("", { name, permissions }); }
  replaceRolePermissions(roleId: string, permissions: PermissionGrant[]) {
    return this.put<ManagedRole>(`/${encodeURIComponent(roleId)}/permissions`, { permissions });
  }
}

export const roleService = new RoleService();
