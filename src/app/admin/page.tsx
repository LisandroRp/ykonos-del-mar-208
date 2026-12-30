import Link from "next/link";
import { AccountAccessFields } from "@/components/admin/AccountAccessFields";
import { CreatePanel } from "@/components/admin/CreatePanel";
import { ActionForm, Submit } from "@/components/admin/Forms";
import { Panel } from "@/components/admin/Panel";
import { addUnit } from "@/lib/actions";
import { addAccount, changeAccountPassword, editAccount } from "@/lib/account-actions";
import { EMAIL_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/account-policy";
import { requireSuperadmin } from "@/lib/auth";
import { listAccounts, listUnits } from "@/lib/store";

export const metadata = { title: "Administración" };

export default async function Admin() {
  const user = await requireSuperadmin();
  const [units, accounts] = await Promise.all([listUnits(), listAccounts()]);
  const unitOptions = units.map(({ number }) => ({ value: number, label: `Departamento ${number}` }));
  return (
    <Panel user={user}>
      <div className="panel-title">
        <div className="card-heading">
          <div>
            <p className="brand-label">Superadministración</p>
            <h1>Departamentos</h1>
          </div>
          <div className="panel-actions">
            <a className="panel-button secondary" href="/admin/respaldo" download>Descargar respaldo</a>
            <Link className="panel-button secondary" href="/admin/plantilla">Plantilla</Link>
          </div>
        </div>
        <p>Abrí una guía o administrá las cuentas del edificio.</p>
      </div>

      <div className="dashboard-grid">
        <section className="panel-card unit-list">
          <div className="card-heading"><h2>Departamentos</h2><span className="panel-count">{units.length}</span></div>
          <ul className="panel-list">
            {units.map(({ number, users }) => (
              <li key={number}>
                <Link className="unit-row" href={`/${number}`} prefetch={false}>
                  <span className="unit-number" aria-hidden="true">{number}</span>
                  <span><strong>Departamento {number}</strong><small>{users === 1 ? "1 usuario" : `${users} usuarios`}</small></span>
                  <span className="row-arrow" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="dashboard-forms">
          <CreatePanel title="Crear departamento">
            <ActionForm action={addUnit} className="panel-form">
              <label>Número de departamento<input name="number" placeholder="Ej. 309" maxLength={7} required /></label>
              <Submit>Crear departamento</Submit>
            </ActionForm>
          </CreatePanel>

          <CreatePanel title="Crear usuario">
            <ActionForm action={addAccount} className="panel-form">
              <label>Correo electrónico<input name="username" type="email" autoComplete="off" autoCapitalize="none" maxLength={EMAIL_MAX_LENGTH} required /></label>
              <label>Contraseña<input type="password" name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required /><small>Al menos {PASSWORD_MIN_LENGTH} caracteres.</small></label>
              <AccountAccessFields units={unitOptions} />
              <Submit>Crear usuario</Submit>
            </ActionForm>
          </CreatePanel>
        </div>
      </div>

      <section className="panel-card owners-panel">
        <div className="card-heading"><h2>Usuarios</h2><span className="panel-count">{accounts.length}</span></div>
        <p>Al cambiar permisos o contraseña se cierran las sesiones de esa cuenta.</p>
        <ul className="account-list">
          {accounts.map((account) => (
            <li key={account.id} className="account-card">
              <div className="card-heading">
                <strong className="account-email">{account.username}{account.id === user.id ? " · Tu cuenta" : ""}</strong>
                <div className="account-badges">
                  <span className="panel-count">{account.role === "superadmin" ? "Superadmin" : `Dueño · ${account.unit}`}</span>
                  <span className="account-status" data-active={account.active === 1}>{account.active ? "Activo" : "Desactivado"}</span>
                </div>
              </div>
              <div className="account-forms">
                <CreatePanel title="Permisos y acceso">
                  <ActionForm key={`${account.role}-${account.unit}-${account.active}`}
                    action={editAccount.bind(null, account.id)} className="panel-form">
                    <AccountAccessFields role={account.role} unit={account.unit} active={account.active}
                      showActive units={unitOptions} />
                    <Submit quiet>Guardar permisos</Submit>
                  </ActionForm>
                </CreatePanel>
                <CreatePanel title="Cambiar contraseña">
                  <ActionForm action={changeAccountPassword.bind(null, account.id)} className="panel-form">
                    <label>Nueva contraseña<input type="password" name="password" autoComplete="new-password"
                      minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required /></label>
                    <label>Repetir contraseña<input type="password" name="confirmation" autoComplete="new-password"
                      minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required /></label>
                    <Submit quiet>Cambiar contraseña</Submit>
                  </ActionForm>
                </CreatePanel>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Panel>
  );
}
