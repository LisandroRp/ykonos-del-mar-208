import { Footer } from "@/components/Footer";
import { PageHero } from "@/components/PageHero";
import type { SharedGuide } from "@/lib/shared-guide";

export function LocationSection({ homeHref, location }: { homeHref: string; location: SharedGuide["location"] }) {
  const address = encodeURIComponent(`${location.street}, ${location.city}`);
  return (
    <div className="page-shell">
      <PageHero homeHref={homeHref} compact title="Ubicación" />

      <main className="px-4 pb-11 pt-6">
        <section className="mb-4 rounded-[18px] bg-white p-5 shadow-card">
          <div className="flex items-center gap-3.5">
            <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[14px] bg-[#f1f0ed] text-[23px]">
              📍
            </div>
            <div>
              <h2 className="mb-1 text-lg font-semibold">{location.name}</h2>
              <p className="m-0 text-sm leading-5 text-[#777]">
                {location.street}
                <br />
                {location.city}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-[#f7f6f3] p-3">
              <div className="mb-1 text-[11px] uppercase tracking-[1px] text-[#999]">
                Zona
              </div>
              <div className="text-sm font-medium">{location.area}</div>
            </div>
            <div className="rounded-xl bg-[#f7f6f3] p-3">
              <div className="mb-1 text-[11px] uppercase tracking-[1px] text-[#999]">
                Referencia
              </div>
              <div className="text-sm font-medium">{location.reference}</div>
            </div>
          </div>
        </section>

        <div className="mb-4 h-[310px] overflow-hidden rounded-[18px] bg-[#ddd] shadow-card min-[431px]:h-[340px]">
          <iframe
            src={`https://maps.google.com/maps?q=${address}&z=16&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0"
            title={`Mapa de ${location.name}`}
          />
        </div>

        <a
          className="flex w-full items-center justify-center rounded-[14px] bg-[#222] p-4 text-[15px] font-semibold text-white no-underline transition hover:opacity-90"
          href={`https://www.google.com/maps/search/?api=1&query=${address}`}
          target="_blank"
          rel="noreferrer"
        >
          📍&nbsp;&nbsp;Abrir en Google Maps
        </a>

        <Footer />
      </main>
    </div>
  );
}
