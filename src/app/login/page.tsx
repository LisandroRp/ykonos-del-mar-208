import { redirect } from "next/navigation";
import { ActionForm, Submit } from "@/components/admin/Forms";
import { heroImage } from "@/data/site";
import { login } from "@/lib/actions";
import { EMAIL_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/account-policy";
import { currentUser } from "@/lib/auth";
import { unitPattern } from "@/lib/guide-model";
import { getUnit } from "@/lib/store";

export const metadata = { title: "Iniciar sesión" };

export default async function Login({ searchParams }: { searchParams: Promise<{ depto?: string }> }) {
  const [{ depto }, user] = await Promise.all([searchParams, currentUser()]);
  const requested = typeof depto === "string" && unitPattern.test(depto) ? depto : "";
  if (user) redirect(user.unit ? `/${user.unit}` : requested && await getUnit(requested) ? `/${requested}` : "/admin");

  return (
    <main className="entry-page">
      <div className="entry-photo" style={{ backgroundImage: `url("${heroImage}")` }} />
      <section className="entry-content page-enter">
        <p className="brand-label">Ykonos del Mar</p>
        <h1>Iniciar sesión</h1>
        <p>Entrá al panel para administrar tu guía.</p>
        <ActionForm action={login} className="panel-form login-form">
          <input type="hidden" name="unit" value={requested} />
          <label>Correo electrónico<input name="username" type="email" autoComplete="username" autoCapitalize="none" maxLength={EMAIL_MAX_LENGTH} required /></label>
          <label>Contraseña<input name="password" type="password" autoComplete="current-password" minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required /></label>
          <Submit>Entrar</Submit>
        </ActionForm>
      </section>
    </main>
  );
}
