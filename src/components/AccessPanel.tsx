"use client";

import { useEffect, useState } from "react";
import { Button, Card, ErrorBox, Input, Label, Select } from "./ui";

type User = { id: string; username: string; isActive: boolean; roles: string[] };
type Role = { id: string; name: string; permissions: string[] };
const grants = ["Files:Read", "Files:Upload", "Files:Download", "Files:Delete", "Files:Update", "Users:Manage", "Roles:Manage", "*:*"];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? `Yêu cầu thất bại (${response.status})`);
  return body.metadata as T;
}

export function AccessPanel({ canUsers, canRoles }: { canUsers: boolean; canRoles: boolean }) {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [roleIds, setRoleIds] = useState<string[]>([]);
  const [roleName, setRoleName] = useState(""); const [permissions, setPermissions] = useState<string[]>([]);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  async function load() {
    setError("");
    try {
      const [u, r] = await Promise.all([canUsers ? api<User[]>("/api/nimbus/users") : Promise.resolve([]), canRoles ? api<Role[]>("/api/nimbus/roles") : Promise.resolve([])]);
      setUsers(u); setRoles(r);
    } catch (e) { setError((e as Error).message); }
  }
  useEffect(() => { load(); }, [canUsers, canRoles]);
  async function createUser(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    try { await api("/api/nimbus/users", { method: "POST", body: JSON.stringify({ username, password, roleIds }) }); setUsername(""); setPassword(""); setRoleIds([]); setNotice("Tài khoản đã được tạo."); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function assign(user: User, roleId: string, checked: boolean) {
    const ids = roles.filter(r => user.roles.includes(r.name)).map(r => r.id);
    const next = checked ? [...new Set([...ids, roleId])] : ids.filter(id => id !== roleId);
    try { await api(`/api/nimbus/users/${user.id}/roles`, { method: "PUT", body: JSON.stringify({ roleIds: next }) }); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function createRole(event: React.FormEvent) {
    event.preventDefault(); setError(""); setNotice("");
    try {
      const grantsBody = permissions.map(value => { const [functionName, action] = value.split(":"); return { function: functionName === "*" ? "All" : functionName, action: action === "*" ? "All" : action }; });
      await api("/api/nimbus/roles", { method: "POST", body: JSON.stringify({ name: roleName, permissions: grantsBody }) }); setRoleName(""); setPermissions([]); setNotice("Vai trò đã được tạo."); await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function saveRole(role: Role) {
    setError(""); setNotice("");
    try {
      const grantsBody = role.permissions.map(value => { const [functionName, action] = value.split(":"); return { function: functionName === "*" ? "All" : functionName, action: action === "*" ? "All" : action }; });
      await api(`/api/nimbus/roles/${role.id}/permissions`, { method: "PUT", body: JSON.stringify({ permissions: grantsBody }) });
      setNotice(`Đã cập nhật quyền cho vai trò ${role.name}.`); await load();
    } catch (e) { setError((e as Error).message); }
  }
  return <div className="space-y-4">{error && <ErrorBox>{error}</ErrorBox>}{notice && <p className="rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">{notice}</p>}
    {canUsers && <Card title="Người dùng"><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="py-2">Tài khoản</th><th className="py-2">Trạng thái</th><th className="py-2">Vai trò</th></tr></thead><tbody className="divide-y">{users.map(user => <tr key={user.id}><td className="py-3 font-medium">{user.username}</td><td className="py-3">{user.isActive ? "Đang hoạt động" : "Đã khóa"}</td><td className="py-3"><div className="flex flex-wrap gap-3">{roles.map(role => <label key={role.id} className="inline-flex items-center gap-1.5 text-xs"><input type="checkbox" checked={user.roles.includes(role.name)} onChange={e => assign(user, role.id, e.target.checked)} />{role.name}</label>)}</div></td></tr>)}</tbody></table>{users.length === 0 && <p className="py-5 text-sm text-muted-foreground">Chưa có tài khoản.</p>}</div><form onSubmit={createUser} className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-2"><label><Label>Tên đăng nhập</Label><Input value={username} onChange={e => setUsername(e.target.value)} required /></label><label><Label>Mật khẩu</Label><Input type="password" minLength={12} value={password} onChange={e => setPassword(e.target.value)} required /></label><label className="sm:col-span-2"><Label>Vai trò ban đầu</Label><Select multiple value={roleIds} onChange={e => setRoleIds(Array.from(e.target.selectedOptions, x => x.value))} className="min-h-24">{roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}</Select></label><div><Button>Tạo người dùng</Button></div></form></Card>}
    {canRoles && <Card title="Vai trò và quyền"><div className="space-y-3">{roles.map(role => <div key={role.id} className="rounded-lg border bg-muted/50 p-3"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">{role.name}</h3><Button variant="secondary" className="py-1 text-xs" onClick={() => saveRole(role)}>Lưu quyền</Button></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{grants.map(grant => <label key={grant} className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={role.permissions.includes(grant)} onChange={e => setRoles(items => items.map(item => item.id === role.id ? { ...item, permissions: e.target.checked ? [...new Set([...item.permissions, grant])] : item.permissions.filter(x => x !== grant) } : item))} />{grant}</label>)}</div></div>)}{roles.length === 0 && <p className="text-sm text-muted-foreground">Chưa có vai trò.</p>}</div><form onSubmit={createRole} className="mt-5 space-y-3 border-t pt-4"><label className="block max-w-sm"><Label>Tên vai trò mới</Label><Input value={roleName} onChange={e => setRoleName(e.target.value)} required /></label><fieldset><legend className="mb-2 text-xs font-medium">Quyền ban đầu</legend><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{grants.map(grant => <label key={grant} className="inline-flex items-center gap-2 text-xs"><input type="checkbox" checked={permissions.includes(grant)} onChange={e => setPermissions(v => e.target.checked ? [...v, grant] : v.filter(x => x !== grant))} />{grant}</label>)}</div></fieldset><Button>Tạo vai trò</Button></form></Card>}
  </div>;
}
