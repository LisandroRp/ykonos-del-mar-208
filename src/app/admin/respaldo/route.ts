import { requireSuperadmin } from "@/lib/auth";
import { exportGuideBackup } from "@/lib/store";

export async function GET() {
  await requireSuperadmin();
  const backup = await exportGuideBackup();
  const date = backup.createdAt.replace(/[:.]/g, "-");
  return Response.json(backup, {
    headers: {
      "Content-Disposition": `attachment; filename="ykonos-respaldo-${date}.json"`,
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin"
    }
  });
}
