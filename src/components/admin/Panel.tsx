import Image from "next/image";
import Link from "next/link";
import { logout } from "@/lib/actions";
import type { User } from "@/lib/store";
import { Submit } from "./Forms";

export function Panel({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className="panel-shell">
      <header className="panel-header">
        <div className="panel-header-inner">
          <div className="panel-brand">
            <Image className="panel-logo" src="/icon.png" alt="" width={40} height={40} />
            <div>Ykonos del Mar<small>Administración de guías</small></div>
          </div>
          <div className="panel-account">
            <span>{user.username}<small>{user.role === "superadmin" ? "Superadmin" : `Dueño · ${user.unit}`}</small></span>
            <form action={logout}><Submit quiet>Cerrar sesión</Submit></form>
          </div>
        </div>
      </header>
      <main className="panel-main page-enter">{children}</main>
    </div>
  );
}

export function UnitNavigation({ unit, tab }: { unit: string; tab: "contenido" | "enlaces" }) {
  return (
    <nav className="panel-tabs" aria-label="Departamento">
      <Link href={`/${unit}`} aria-current={tab === "contenido" ? "page" : undefined}>Editar guía</Link>
      <Link href={`/${unit}?tab=enlaces`} aria-current={tab === "enlaces" ? "page" : undefined}>Enlaces de huéspedes</Link>
    </nav>
  );
}
