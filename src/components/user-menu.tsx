"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { UserRound } from "lucide-react";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";
import { signOut } from "@/app/auth-actions";

type UserMenuProps = {
  username: string | null;
  displayName: string | null;
  role: "user" | "staff" | "admin" | "superadmin";
  /** `barra`: ícono de la barra inferior móvil; el menú se abre hacia arriba. */
  variant?: "encabezado" | "barra";
  active?: boolean;
};

const roleLabels = { user: "Usuario", staff: "Staff", admin: "Admin", superadmin: "Superadmin" } as const;

export function UserMenu({ username, displayName, role, variant = "encabezado", active = false }: UserMenuProps) {
  const menuId = useId();
  const inBar = variant === "barra";
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusAfterOpen = useRef<"first" | "last" | null>(null);
  const identity = username ? `@${username}` : displayName || "Mi cuenta";

  function menuItems() {
    return Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  }

  useEffect(() => {
    if (!open || !focusAfterOpen.current) return;
    const items = menuItems();
    const target = focusAfterOpen.current === "last" ? items.at(-1) : items[0];
    focusAfterOpen.current = null;
    target?.focus();
  }, [open]);

  useEffect(() => {
    function closeFromOutside(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function closeFromEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !open) return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeFromEscape);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeFromEscape);
    };
  }, [open]);

  function openFromKeyboard(position: "first" | "last") {
    focusAfterOpen.current = position;
    setOpen(true);
  }

  function handleMenuKeys(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = menuItems();
    if (!items.length) return;
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0
      : event.key === "End" ? items.length - 1
        : event.key === "ArrowDown" ? (current + 1) % items.length
          : (current <= 0 ? items.length : current) - 1;
    items[next]?.focus();
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Menú de usuario: ${identity}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") { event.preventDefault(); openFromKeyboard("first"); }
          if (event.key === "ArrowUp") { event.preventDefault(); openFromKeyboard("last"); }
        }}
        className={inBar
          ? cn("relative grid size-12 place-items-center rounded-full", active || open ? "text-hueso" : "text-tabaco hover:text-hueso", focusRing)
          : "flex cursor-pointer items-center gap-2 font-bold text-zinc-200 transition-colors hover:text-white"}
      >
        {inBar ? <>
          <UserRound className="size-[21px] stroke-[1.6]" aria-hidden="true" />
          {active ? <span aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-3.5 rounded-full bg-acento" /> : null}
        </> : <>
        <span className="grid size-9 place-items-center rounded-full border border-white/15 bg-zinc-900 text-white">
          {(username ?? displayName ?? "U").slice(0, 1).toUpperCase()}
        </span>
        <span className="hidden sm:inline">{identity}</span>
        </>}
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Opciones de usuario"
          onKeyDown={handleMenuKeys}
          className={cn("public-raised absolute right-0 z-20 w-60 border public-rule p-4 text-zinc-100 shadow-2xl shadow-black/50", inBar ? "bottom-full mb-4 rounded-panel" : "mt-3")}
        >
          <p className="font-black">{username ? `@${username}` : "Usuario sin username"}</p>
          {displayName ? <p className="text-sm text-zinc-400">{displayName}</p> : null}
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">{roleLabels[role]}</p>
          <div className="mt-4 flex flex-col gap-3 border-t public-rule pt-4">
            <Link role="menuitem" href="/cuenta" onClick={() => setOpen(false)} className="hover:text-orange-400">Mi cuenta</Link>
            {role !== "user" ? <Link role="menuitem" href="/staff" onClick={() => setOpen(false)} className="hover:text-orange-400">Panel staff</Link> : null}
            <form action={signOut}>
              <button role="menuitem" type="submit" className="font-medium hover:text-orange-400">Cerrar sesión</button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
