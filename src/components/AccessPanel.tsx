"use client";

import { useEffect, useState } from "react";
import { accessManagementService } from "@/lib/services";
import { Button, Card, ErrorBox, Input, Label, Select } from "./ui";
import type { ManagedRole, ManagedUser, PermissionCatalogItem } from "@/lib/services";

type User = ManagedUser;
type Role = ManagedRole;
export function AccessPanel({ canUsers, canRoles }: { canUsers: boolean; canRoles: boolean }) {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [roleIds, setRoleIds] = useState<string[]>([]);
  const [roleName, setRoleName] = useState(""); const [selectedPermissionKeys, setSelectedPermissionKeys] = useState<string[]>([]);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  async function load() {
    setError("");
    try {
      const [u, r, c] = await Promise.all([
        canUsers ? accessManagementService.users() : Promise.resolve([]),
        canRoles ? accessManagementService.roles() : Promise.resolve([]),
        canRoles ? accessManagementService.permissionCatalog() : Promise.resolve([]),
      ]);
      setUsers(u); setRoles(r); setCatalog(c);
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { load(); }, [canUsers, canRoles]);
  async function createUser(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    try { await accessManagementService.createUser({ username, password, roleIds }); setUsername(""); setPassword(""); setRoleIds([]); setNotice("Tài khoản đã được tạo."); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function assign(user: User, roleId: string, checked: boolean) {
    const ids = roles.filter(r => user.roles.includes(r.name)).map(r => r.id);
    const next = checked ? [...new Set([...ids, roleId])] : ids.filter(id => id !== roleId);
    try { await accessManagementService.replaceUserRoles(user.id, next); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function createRole(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      await accessManagementService.createRole(roleName, catalog.filter(grant => selectedPermissionKeys.includes(grant.key)).map(({ function: fn, action }) => ({ function: fn, action }))); setRoleName(""); setSelectedPermissionKeys([]); setNotice("Vai trò đã được tạo."); await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function saveRole(role: Role) {
    setError(""); setNotice("");
    try {
      await accessManagementService.replaceRolePermissions(role.id, catalog.filter(grant => role.permissions.includes(grant.key)).map(({ function: fn, action }) => ({ function: fn, action })));
      setNotice(`Đã cập nhật quyền cho vai trò ${role.name}.`); await load();
    } catch (e) { setError((e as Error).message); }
  }
  return <div className="space-y-4">{error && <ErrorBox>{error}</ErrorBox>}{notice && <p className="rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">{notice}</p>}
    {canUsers && <Card title="Người dùng"><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-2">Tài khoản</th><th className="py-2">Trạng thái</th><th className="py-2">Vai trò</th></tr></thead><tbody className="divide-y">{users.map(user => <tr key={user.id}><td className="py-3 font-medium">{user.username}</td><td className="py-3">{user.isActive ? "Đang hoạt động" : "Đã khóa"}</td><td className="py-3"><div className="flex flex-wrap gap-3">{roles.map(role => <label key={role.id} className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={user.roles.includes(role.name)} onChange={e => assign(user, role.id, e.target.checked)} />{role.name}</label>)}</div></td></tr>)}</tbody></table>{users.length === 0 && <p className="py-5 text-sm text-muted-foreground">Chưa có tài khoản.</p>}</div><form onSubmit={createUser} className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-2"><label><Label>Tên đăng nhập</Label><Input value={username} onChange={e => setUsername(e.target.value)} required /></label><label><Label>Mật khẩu</Label><Input type="password" minLength={12} value={password} onChange={e => setPassword(e.target.value)} required /></label><label className="sm:col-span-2"><Label>Vai trò ban đầu</Label><Select multiple value={roleIds} onChange={e => setRoleIds(Array.from(e.target.selectedOptions, x => x.value))} className="min-h-24">{roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</Select></label><div><Button>Tạo người dùng</Button></div></form></Card>}
    {canRoles && <Card title="Vai trò và quyền"><div className="space-y-3">{roles.map(role => <div key={role.id} className="rounded-lg border bg-muted/50 p-3"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">{role.name}</h3><Button variant="secondary" className="py-1 text-xs" onClick={() => saveRole(role)}>Lưu quyền</Button></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{catalog.map(grant => <label key={grant.key} className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={role.permissions.includes(grant.key)} onChange={e => setRoles(items => items.map(item => item.id === role.id ? { ...item, permissions: e.target.checked ? [...new Set([...item.permissions, grant.key])] : item.permissions.filter(x => x !== grant.key) } : item))} />{grant.key}</label>)}</div></div>)}{roles.length === 0 && <p className="text-sm text-muted-foreground">Chưa có vai trò.</p>}</div><form onSubmit={createRole} className="mt-5 space-y-3 border-t pt-4"><label className="block max-w-sm"><Label>Tên vai trò mới</Label><Input value={roleName} onChange={e => setRoleName(e.target.value)} required /></label><fieldset><legend className="mb-2 text-xs font-medium">Quyền ban đầu</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{catalog.map(grant => <label key={grant.key} className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={selectedPermissionKeys.includes(grant.key)} onChange={e => setSelectedPermissionKeys(values => e.target.checked ? [...values, grant.key] : values.filter(value => value !== grant.key))} />{grant.key}</label>)}</div></fieldset><Button>Tạo vai trò</Button></form></Card>}
  </div>;
}
