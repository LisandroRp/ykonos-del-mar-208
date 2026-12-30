import Link from "next/link";
import { CreatePanel } from "@/components/admin/CreatePanel";
import { ActionForm, Submit } from "@/components/admin/Forms";
import { Panel } from "@/components/admin/Panel";
import { addOwner, addUnit, assignOwner } from "@/lib/actions";
import { EMAIL_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/account-policy";
import { requireSuperadmin } from "@/lib/auth";
import { listOwners, listUnits } from "@/lib/store";

export const metadata = { title: "Administración" };

function UnitOptions({ units }: { units: Awaited<ReturnType<typeof listUnits>> }) {
  return units.map(({ number }) => <option key={number} value={number}>Departamento {number}</option>);
}

export default async function Admin() {
  const user = await requireSuperadmin();
  const [units, owners] = await Promise.all([listUnits(), listOwners()]);
  return (
    <Panel user={user}>
      <div className="panel-title">
        <div className="card-heading">
          <div>
            <p className="brand-label">Superadministración</p>
            <h1>Departamentos</h1>
          </div>
          <Link className="panel-button secondary" href="/admin/plantilla">Plantilla</Link>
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
            <ActionForm action={addOwner} className="panel-form">
              <label>Correo electrónico<input name="username" type="email" autoComplete="off" autoCapitalize="none" maxLength={EMAIL_MAX_LENGTH} required /></label>
              <label>Contraseña<input type="password" name="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required /><small>Al menos {PASSWORD_MIN_LENGTH} caracteres.</small></label>
              <label>Departamento<select name="unit" required defaultValue=""><option value="" disabled>Elegí un departamento</option><UnitOptions units={units} /></select></label>
              <Submit>Crear usuario</Submit>
            </ActionForm>
          </CreatePanel>
        </div>
      </div>

      <section className="panel-card owners-panel">
        <div className="card-heading"><h2>Usuarios asignados</h2><span className="panel-count">{owners.length}</span></div>
        {owners.length === 0 ? <p className="panel-muted">Todavía no hay usuarios asignados.</p> : (
          <ul className="panel-list">
            {owners.map((owner) => (
              <li key={owner.id} className="owner-row">
                <strong>{owner.username}</strong>
                <ActionForm key={owner.unit} action={assignOwner.bind(null, owner.id)} className="assignment-form">
                  <select aria-label={`Departamento de ${owner.username}`} name="unit" defaultValue={owner.unit}><UnitOptions units={units} /></select>
                  <Submit quiet>Actualizar asignación</Submit>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Panel>
  );
}
