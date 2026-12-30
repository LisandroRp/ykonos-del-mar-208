import { grantGuestAccess } from "@/lib/guest";

export async function GET(_: Request, { params }: { params: Promise<{ unit: string; code: string }> }) {
  const { unit, code } = await params;
  const granted = await grantGuestAccess(unit, code);
  return new Response(null, {
    status: 303,
    headers: {
      Location: granted ? `/${unit}/guia` : "/sin-acceso",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer"
    }
  });
}
