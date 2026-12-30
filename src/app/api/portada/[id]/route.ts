import { z } from "zod";
import { getPublishedListings } from "@/lib/public-marketplace";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const [listing] = await getPublishedListings([id]);
  const url = listing?.photos[0]?.url;
  if (!url) return new Response(null, { status: 404 });
  return new Response(null, { status: 307, headers: { Location: url, "Cache-Control": "no-store" } });
}
