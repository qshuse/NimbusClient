"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/format";
import type { MessageKey, MessageParams } from "@/lib/i18n";
import { roleService, type ManagedRole, type PermissionCatalogItem } from "@/lib/services/role-service";
import { userService, type ManagedUser } from "@/lib/services/user-service";
import { Icon } from "./Icon";
import { useLanguage } from "./LanguageProvider";
import { Badge, Button, Card, EmptyState, ErrorBox, Input, Label, Notice } from "./ui";

type User = ManagedUser;
type Role = ManagedRole;
type NoticeMessage = { key: MessageKey; params?: MessageParams };

const permissionFunctions = new Map<string, MessageKey>([
  ["Files", "permissions.files"], ["Users", "permissions.users"], ["Roles", "permissions.roles"],
]);
const permissionActions = new Map<string, MessageKey>([
  ["Read", "permissions.read"], ["Create", "permissions.create"], ["Update", "permissions.update"],
  ["Delete", "permissions.delete"], ["Upload", "permissions.upload"], ["Download", "permissions.download"], ["Manage", "permissions.manage"],
]);

const minPasswordLength = 12;

function isAdministratorRole(role: Role) {
  return role.permissions.includes("*:*");
}

function groupCatalog(catalog: PermissionCatalogItem[]) {
  const groups = new Map<string, PermissionCatalogItem[]>();
  for (const grant of catalog) groups.set(grant.function, [...(groups.get(grant.function) ?? []), grant]);
  return [...groups.entries()];
}

function toggle(values: string[], value: string, checked: boolean) {
  return checked ? [...new Set([...values, value])] : values.filter((item) => item !== value);
}

function CheckChip({ checked, onChange, children, disabled }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={cn(
      "inline-flex min-h-9 max-w-full cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/30",
      checked ? "border-primary-border bg-primary-soft text-primary" : "bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
      disabled && "cursor-not-allowed opacity-60",
    )}>
      <input type="checkbox" className="size-4 shrink-0" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </label>
  );
}

function PermissionGrid({ catalog, selected, onToggle }: {
  catalog: PermissionCatalogItem[];
  selected: string[];
  onToggle: (key: string, checked: boolean) => void;
}) {
  const { t } = useLanguage();
  function permissionLabel(value: string, labels: Map<string, MessageKey>) {
    const key = labels.get(value);
    return key ? t(key) : value;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {groupCatalog(catalog).map(([fn, grants]) => (
        <fieldset key={fn} className="min-w-0 rounded-md border bg-card p-3">
          <legend className="sr-only">{permissionLabel(fn, permissionFunctions)}</legend>
          <p aria-hidden="true" className="mb-2 text-xs font-bold tracking-[.08em] text-muted-foreground uppercase">{permissionLabel(fn, permissionFunctions)}</p>
          <div className="flex flex-wrap gap-1.5">
            {grants.map((grant) => (
              <CheckChip key={grant.key} checked={selected.includes(grant.key)} onChange={(checked) => onToggle(grant.key, checked)}>
                {permissionLabel(grant.action, permissionActions)}
              </CheckChip>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

export function AccessPanel({ canUsers, canRoles }: { canUsers: boolean; canRoles: boolean }) {
  const { t, localeTag } = useLanguage();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [catalog, setCatalog] = useState<PermissionCatalogItem[]>([]);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [roleName, setRoleName] = useState("");
  const [selectedPermissionKeys, setSelectedPermissionKeys] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [createError, setCreateError] = useState<unknown>(null);
  const [userValidation, setUserValidation] = useState<MessageKey | null>(null);
  const [roleValidation, setRoleValidation] = useState(false);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const userDialog = useRef<HTMLDialogElement>(null);
  const userForm = useRef<HTMLFormElement>(null);
  const assignableRoles = roles.filter((role) => !isAdministratorRole(role));
  const creatingUser = busy === "create-user";

  async function load() {
    setError(null);
    try {
      const [u, r, c] = await Promise.all([
        canUsers ? userService.users() : Promise.resolve([]),
        canRoles ? roleService.roles() : Promise.resolve([]),
        canRoles ? roleService.permissionCatalog() : Promise.resolve([]),
      ]);
      setUsers(u);
      setRoles(r);
      setCatalog(c.filter((grant) => grant.key !== "*:*"));
    } catch (e) {
      setError(e);
    }
  }

  useEffect(() => { load(); }, [canUsers, canRoles]);

  async function run(key: string, action: () => Promise<void>) {
    setError(null);
    setNotice(null);
    setBusy(key);
    try {
      await action();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const username = String(fields.get("username") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    setCreateError(null);
    const validation = !username ? "validation.username" : password.length < minPasswordLength ? "validation.passwordLength" : null;
    setUserValidation(validation);
    if (validation) return;
    setError(null);
    setNotice(null);
    setBusy("create-user");
    try {
      await userService.createUser({ username, password, roleIds: roleIds.filter((id) => assignableRoles.some((role) => role.id === id)) });
      userDialog.current?.close();
      setNotice({ key: "access.userCreated" });
      await load();
    } catch (e) {
      setCreateError(e);
    } finally {
      setBusy(null);
    }
  }

  function assign(user: User, roleId: string, checked: boolean) {
    const ids = roles.filter((r) => user.roles.includes(r.name)).map((r) => r.id);
    return run(`user-${user.id}`, async () => {
      await userService.replaceUserRoles(user.id, toggle(ids, roleId, checked));
      await load();
    });
  }

  function createRole(event: React.FormEvent) {
    event.preventDefault();
    const name = roleName.trim();
    setRoleValidation(!name);
    if (!name) return;
    return run("create-role", async () => {
      await roleService.createRole(name, catalog
        .filter((grant) => selectedPermissionKeys.includes(grant.key))
        .map(({ function: fn, action }) => ({ function: fn, action })));
      setRoleName("");
      setSelectedPermissionKeys([]);
      setNotice({ key: "access.roleCreated" });
      await load();
    });
  }

  function saveRole(role: Role) {
    return run(`role-${role.id}`, async () => {
      await roleService.replaceRolePermissions(role.id, catalog
        .filter((grant) => role.permissions.includes(grant.key))
        .map(({ function: fn, action }) => ({ function: fn, action })));
      setNotice({ key: "access.roleUpdated", params: { name: role.name } });
      await load();
    });
  }

  const activeUsers = users.filter((u) => u.isActive).length;

  return (
    <div className="space-y-5">
      {error != null && <ErrorBox error={error} />}
      {notice && <Notice>{t(notice.key, notice.params)}</Notice>}

      <dl className="workspace-panel grid grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-2 rounded-[11px] border bg-card p-3 sm:gap-4 sm:p-4">
        {[
          canUsers && { label: t("access.accounts"), value: users.length, icon: "user" as const },
          canUsers && { label: t("access.activeTotal"), value: activeUsers, icon: "check" as const },
          canRoles && { label: t("access.roles"), value: roles.length, icon: "shield" as const },
        ].map((stat) => stat && (
          <div key={stat.label} className="flex items-center gap-2 rounded-md bg-muted px-2.5 py-2 sm:gap-3">
            <span className="hidden size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary sm:grid"><Icon name={stat.icon} className="size-4.5" /></span>
            <div>
              <dt className="text-xs font-semibold text-muted-foreground sm:text-sm">{stat.label}</dt>
              <dd className="text-[1.4rem] leading-tight font-bold tabular-nums tracking-[-.03em]">{stat.value.toLocaleString(localeTag)}</dd>
            </div>
          </div>
        ))}
      </dl>

      {canUsers && (
        <>
          <Card title={t("access.users")} icon="user" actions={
            <Button type="button" aria-haspopup="dialog" onClick={() => userDialog.current?.showModal()} disabled={busy !== null && !creatingUser}>
              <Icon name="plus" className="size-4" /> {t("access.addUser")}
            </Button>
          }>
            {users.length === 0 ? (
              <div className="rounded-lg border"><EmptyState icon="user" title={t("access.noUsers")} /></div>
            ) : (
              <div className="workspace-table-region rounded-lg border">
                <table role="table" aria-label={t("access.userList")} className="workspace-table w-full table-fixed text-left text-sm">
                  <thead>
                    <tr>
                      <th scope="col" className="w-[30%]">{t("auth.username")}</th>
                      <th scope="col" className="w-40">{t("common.status")}</th>
                      <th scope="col">{t("access.roles")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id}>
                        <td className="table-wide">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-bold text-primary uppercase">
                              {user.username.slice(0, 1)}
                            </span>
                            <span className="min-w-0 font-semibold wrap-anywhere">{user.username}</span>
                          </div>
                        </td>
                        <td>
                          <span className="table-cell-label" aria-hidden="true">{t("common.status")}</span>
                          <Badge tone={user.isActive ? "green" : "gray"}>
                            <span className="size-1.5 rounded-full bg-current opacity-75" />
                            {t(user.isActive ? "access.active" : "access.locked")}
                          </Badge>
                        </td>
                        <td className="table-wide">
                          <span className="table-cell-label" aria-hidden="true">{t("access.roles")}</span>
                          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("access.userRoles", { username: user.username })}>
                            {assignableRoles.map((role) => (
                              <CheckChip key={role.id} checked={user.roles.includes(role.name)} disabled={busy === `user-${user.id}`}
                                onChange={(checked) => assign(user, role.id, checked)}>
                                {role.name}
                              </CheckChip>
                            ))}
                            {user.roles.filter((name) => !assignableRoles.some((role) => role.name === name)).map((name) => (
                              <Badge key={name} tone="blue"><span className="wrap-anywhere">
                                {roles.some((role) => role.name === name && isAdministratorRole(role)) ? t("access.systemAdmin") : name}
                              </span></Badge>
                            ))}
                            {user.roles.length === 0 && assignableRoles.length === 0 && <span className="text-muted-foreground">{t("common.empty")}</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <dialog ref={userDialog} aria-labelledby="new-user-title"
            className="workspace-dialog fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-[30rem] overflow-y-auto rounded-xl border bg-card text-foreground shadow-xl"
            onCancel={(event) => { if (creatingUser) event.preventDefault(); }}
            onClose={() => {
              userForm.current?.reset();
              setRoleIds([]);
              setCreateError(null);
              setUserValidation(null);
            }}>
            <header className="border-b px-4 py-3.5 sm:px-5">
              <h2 id="new-user-title" className="text-lg font-bold">{t("access.addUser")}</h2>
            </header>
            <form ref={userForm} onSubmit={createUser} noValidate className="space-y-4 p-4 sm:p-5">
              <div>
                <Label htmlFor="new-username">{t("auth.username")}</Label>
                <Input id="new-username" name="username" autoComplete="off" maxLength={100} autoFocus required />
              </div>
              <div>
                <Label htmlFor="new-password" hint={t("access.passwordHint", { min: minPasswordLength })}>{t("auth.password")}</Label>
                <Input id="new-password" name="password" type="password" autoComplete="new-password" minLength={minPasswordLength} maxLength={256} required />
              </div>
              {assignableRoles.length > 0 && <fieldset className="min-w-0">
                <legend className="mb-1.5 text-sm font-semibold">{t("access.initialRoles")}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {assignableRoles.map((role) => (
                      <CheckChip key={role.id} checked={roleIds.includes(role.id)} onChange={(checked) => setRoleIds((ids) => toggle(ids, role.id, checked))}>
                        {role.name}
                      </CheckChip>
                    ))}
                  </div>
              </fieldset>}
              {userValidation && <ErrorBox>{t(userValidation, { min: minPasswordLength })}</ErrorBox>}
              {createError != null && <ErrorBox error={createError} />}
              <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
                <Button variant="secondary" type="button" onClick={() => userDialog.current?.close()} disabled={creatingUser}>{t("common.cancel")}</Button>
                <Button type="submit" disabled={creatingUser}>{t(creatingUser ? "common.creating" : "access.createUser")}</Button>
              </div>
            </form>
          </dialog>
        </>
      )}

      {canRoles && (
        <Card title={t("access.rolesAndPermissions")} icon="shield">
          <div className="space-y-4">
            {roles.length === 0 && <div className="rounded-lg border"><EmptyState icon="shield" title={t("access.noRoles")} /></div>}
            {roles.map((role) => isAdministratorRole(role) ? (
              <div key={role.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted p-3 sm:p-4">
                <h3 className="text-sm font-bold wrap-anywhere" title={role.name}>{t("access.systemAdmin")}</h3>
              </div>
            ) : (
              <section key={role.id} aria-label={t("access.roleLabel", { name: role.name })} className="rounded-lg border bg-muted p-3 sm:p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold wrap-anywhere">{role.name}</h3>
                    <Badge tone="blue">{t(role.permissions.length === 1 ? "access.permissionCount.one" : "access.permissionCount.other", { count: role.permissions.length })}</Badge>
                  </div>
                  <Button variant="secondary" onClick={() => saveRole(role)} disabled={busy === `role-${role.id}`}>
                    <Icon name="check" className="size-4" /> {t(busy === `role-${role.id}` ? "common.saving" : "access.savePermissions")}
                  </Button>
                </div>
                <PermissionGrid catalog={catalog} selected={role.permissions}
                  onToggle={(key, checked) => setRoles((items) => items.map((item) =>
                    item.id === role.id ? { ...item, permissions: toggle(item.permissions, key, checked) } : item))} />
              </section>
            ))}
          </div>

          <form onSubmit={createRole} noValidate className="mt-6 space-y-4 border-t pt-5">
            <h3 className="flex items-center gap-2 text-sm font-bold"><Icon name="plus" className="size-4 text-primary" /> {t("access.newRole")}</h3>
            <div className="max-w-sm">
              <Label htmlFor="new-role">{t("access.roleName")}</Label>
              <Input id="new-role" value={roleName} onChange={(e) => setRoleName(e.target.value)} maxLength={100} required />
            </div>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{t("access.initialPermissions")}</legend>
              <PermissionGrid catalog={catalog} selected={selectedPermissionKeys}
                onToggle={(key, checked) => setSelectedPermissionKeys((values) => toggle(values, key, checked))} />
            </fieldset>
            {roleValidation && <ErrorBox>{t("validation.roleName")}</ErrorBox>}
            <Button type="submit" disabled={busy === "create-role"}>
              <Icon name="plus" className="size-4" /> {t(busy === "create-role" ? "common.creating" : "access.createRole")}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
