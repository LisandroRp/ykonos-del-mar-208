import { Footer } from "@/components/Footer";
import { InventoryList } from "@/components/InventoryList";
import { PageHero } from "@/components/PageHero";
import type { InventoryGroup } from "@/lib/guide-model";

export function InventorySection({ homeHref, inventory }: { homeHref: string; inventory: InventoryGroup[] }) {
  return (
    <div className="page-shell">
      <PageHero homeHref={homeHref} compact title="Inventario" />

      <main className="px-3.5 pb-11 pt-6 min-[431px]:px-4">
        <InventoryList inventory={inventory} />

        <Footer />
      </main>
    </div>
  );
}
