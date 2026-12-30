export const metadata = { title: "Sin acceso" };

export default function NoGuestAccess() {
  return (
    <main className="entry-page entry-page-simple">
      <section className="entry-content page-enter">
        <p className="brand-label">Ykonos del Mar</p>
        <h1>Sin acceso a la guía</h1>
        <p>El enlace no es válido o ya fue renovado. Pedile a tu anfitrión que te comparta un enlace vigente.</p>
      </section>
    </main>
  );
}
