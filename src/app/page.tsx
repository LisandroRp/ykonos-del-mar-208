import { heroImage } from "@/data/site";

export default function Home() {
  return (
    <main className="entry-page">
      <div className="entry-photo" style={{ backgroundImage: `url("${heroImage}")` }} />
      <section className="entry-content">
        <p className="brand-label">Pinamar · Buenos Aires</p>
        <h1>Ykonos del Mar</h1>
        <p>Para consultar la guía de tu estadía, abrí el enlace que te compartió tu anfitrión.</p>
      </section>
    </main>
  );
}
