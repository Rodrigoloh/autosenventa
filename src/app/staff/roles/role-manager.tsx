"use client";

import { useState, useTransition } from "react";
import { setUserRole } from "@/app/staff/operations-actions";
import type { UserWithRole } from "@/app/staff/operations-contract";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/dialog";
import { APP_ROLES, type AppRole } from "@/lib/constants";
import { ROLE_LABEL } from "@/lib/staff-panel/contract";

type StaffUser = UserWithRole;
const ERROR: Record<string, string> = {
  LAST_ADMIN: "No se puede quitar el rol al último admin.", NOT_FOUND: "Esa cuenta ya no existe.",
  FORBIDDEN: "Tu cuenta ya no tiene permiso para cambiar roles.", INVALID: "Revisa el rol y el motivo.",
};
import { cn } from "@/lib/utils";

const date = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" });
const name = (u: StaffUser) => (u.username ? `@${u.username}` : "Sin usuario");

/** Cambio de rol en dos pasos: elegir rol y motivo, luego confirmar. Lo aplica `setUserRole` de BR-27 con auditoría. */
export function RoleManager({ users: initial, viewerId, query }: { users: StaffUser[]; viewerId: string; query: string }) {
  const [users, setUsers] = useState(initial);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [role, setRole] = useState<AppRole>("user");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [pending, startTransition] = useTransition();

  const open = (u: StaffUser) => { setEditing(u); setRole(u.role); setReason(""); setConfirming(false); setError(""); };
  const close = () => setEditing(null);
  const next = () => {
    if (!editing) return;
    if (role === editing.role) return setError("Elige un rol distinto al actual.");
    if (reason.trim().length < 10) return setError("Escribe un motivo de al menos 10 caracteres.");
    setError(""); setConfirming(true);
  };
  const apply = () => startTransition(async () => {
    if (!editing) return;
    const result = await setUserRole(editing.id, role, reason.trim());
    if (!result.ok) { setError(ERROR[result.code] ?? "No pudimos cambiar el rol. Intenta de nuevo."); setConfirming(false); return; }
    setUsers((list) => list.map((u) => (u.id === editing.id ? { ...u, role: result.data.role } : u)));
    setDone(`${name(editing)} ahora es ${ROLE_LABEL[result.data.role]}.`);
    close();
  });

  if (!users.length) return <p className="text-nota text-arena">Ningún usuario coincide con «{query}».</p>;
  return (
    <>
      <p role="status" className={cn("text-nota text-exito", !done && "sr-only")}>{done}</p>
      <ul className="grid gap-2">
        {users.map((u) => (
          <li key={u.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[0.75rem] bg-tarjeta p-4 sm:grid-cols-[minmax(0,1fr)_7rem_auto]">
            <div className="min-w-0">
              <p className="truncate font-medium">{name(u)}</p>
              <p className="truncate text-nota text-arena">{u.displayName ?? "Sin nombre"} · alta {date.format(new Date(u.createdAt))} · {u.listings} anuncios</p>
            </div>
            <span className={cn("etiqueta justify-self-start rounded-full px-2.5 py-1 text-meta max-sm:col-start-1 max-sm:row-start-2",
              u.role === "admin" || u.role === "superadmin" ? "bg-acento/15 text-acento" : u.role === "staff" ? "bg-hueso/10 text-hueso" : "text-tabaco")}>{ROLE_LABEL[u.role]}</span>
            {u.id === viewerId
              ? <span className="text-nota text-tabaco max-sm:row-span-2">Tu cuenta</span>
              : <Button variant="secondary" className="max-sm:row-span-2" onClick={() => open(u)} aria-label={`Cambiar rol de ${name(u)}`}>Cambiar rol</Button>}
          </li>
        ))}
      </ul>

      <Modal open={editing !== null} onClose={close}
        title={confirming ? "Confirmar cambio de rol" : `Cambiar rol de ${editing ? name(editing) : ""}`}
        description={confirming && editing ? `${name(editing)} pasará de ${ROLE_LABEL[editing.role]} a ${ROLE_LABEL[role]}.` : undefined}
        footer={confirming
          ? <><Button variant="ghost" onClick={() => setConfirming(false)}>Volver</Button><Button variant={role === "user" ? "danger" : "primary"} onClick={apply} disabled={pending}>{pending ? "Guardando…" : "Confirmar cambio"}</Button></>
          : <><Button variant="ghost" onClick={close}>Cancelar</Button><Button onClick={next}>Continuar</Button></>}>
        {confirming ? (
          <div className="grid gap-3 text-nota">
            <p className="text-arena">Motivo registrado:</p>
            <blockquote className="border-l-2 border-acento pl-3 text-hueso">{reason.trim()}</blockquote>
            {role === "admin" ? <p className="text-aviso">Admin puede cambiar roles, la selección editorial y el programa de vendedores.</p> : null}
          </div>
        ) : (
          <div className="grid gap-5">
            <Field label="Rol">
              <Select value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
                {APP_ROLES.filter((r) => r !== "superadmin").map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}{editing?.role === r ? " (actual)" : ""}</option>)}
              </Select>
            </Field>
            <Field label="Motivo" hint="Lo ve el equipo en la bitácora, no el usuario." error={error || undefined} required>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className="min-h-24" />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}
