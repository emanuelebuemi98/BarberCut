import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "../actions";

const barberLinks = [
  ["/agenda", "Agenda"],
  ["/rubrica", "Rubrica"],
  ["/profilo", "Profilo e listino"],
  ["/orari", "Orari e assenze"],
] as const;
const adminLinks = [["/amministrazione", "Barbieri"]] as const;

export function StaffShell({ role, active, children }: {
  role: "ADMIN" | "BARBER";
  active?: string;
  children: ReactNode;
}) {
  return (
    <div className="staff-shell stack">
      <header className="card staff-header">
        <div className="staff-header-top">
          <p className="eyebrow">{role === "ADMIN" ? "Amministrazione" : "Area barbiere"}</p>
          <form action={logout}>
            <button className="button quiet" type="submit">Esci</button>
          </form>
        </div>
        <nav className="staff-nav" aria-label={role === "ADMIN" ? "Amministrazione" : "Area barbiere"}>
          {(role === "ADMIN" ? adminLinks : barberLinks).map(([href, label]) => (
            <Link key={href} href={href} className="button quiet" aria-current={active === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
