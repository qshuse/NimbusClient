/** Checks the permission strings issued by the API; the server remains authoritative. */
export class PermissionService {
  has(granted: readonly string[] | null | undefined, required: string): boolean {
    return granted?.includes("*:*" ) === true || granted?.includes(required) === true;
  }
}

export const permissionService = new PermissionService();
