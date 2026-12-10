import { TARJETA_DE_PASO } from "@/lib/publicar/tarjetas";
import type { Metadata } from "next";
import Link from "next/link";
import { EditorNoDisponible } from "./editor-no-disponible";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AsistentePublicar } from "@/components/publicar/asistente";
import type { WizardPhoto } from "@/components/publish/types";
import { StatusLabel } from "@/components/status-label";
import { requireUser } from "@/lib/auth";
import type { ListingStatus } from "@/lib/constants";
import { PUBLISH_STEPS, type StepId } from "@/lib/br28-draft";
import { getPendingListingPhotoUploads, getPrivateListingPhotoAvailability, getPrivateListingPhotos } from "@/lib/listing-media";
import { DELETABLE_LISTING_STATUSES, EDITABLE_LISTING_STATUSES } from "@/lib/listing-validation";
import { getListingCompletenessWeights } from "@/lib/listing-quality";
import { draftFromRows } from "@/lib/publish-draft-mapping";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
/** Fuera del panel de Mi cuenta: el asistente ocupa toda la pantalla en el celular. */
export const metadata: Metadata = { title: "Publicar mi auto", robots: { index: false, follow: false } };

const listingFields = "id,seat_material,insurance_coverage,brand_text,model_text,has_known_issues,has_modifications,last_step,category_id,brand_id,model_id,variant,year,municipality_id,city,state_region,price_mxn,mileage_km,exterior_color,interior_color,body_style,transmission,transmission_speeds,drivetrain,fuel_type,engine,owner_description,ownership_history,maintenance_history,modifications,known_issues,sale_reason,status";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paso?: string; tarjeta?: string }> }) {
  const viewer = await requireUser();
  const { id } = await params;
  const query = await searchParams;
  const requestedStep = Number(query.paso);
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.from("listings").select(listingFields).eq("id", id).eq("owner_id", viewer.id).maybeSingle();
  // Un error de la base (p. ej. una columna que falta por una migración sin aplicar) no es un 404: se registra y se ofrece reintentar.
  if (error) {
    console.error("[editar] no se pudo leer el anuncio", { listingId: id, code: error.code, message: error.message, details: error.details, hint: error.hint });
    return <EditorNoDisponible />;
  }
  if (!data) notFound();

  const status = data.status as ListingStatus;
  if (!EDITABLE_LISTING_STATUSES.includes(status as (typeof EDITABLE_LISTING_STATUSES)[number])) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-12">
        <StatusLabel status={status} />
        <h1 className="mt-3 text-4xl titulo">Este anuncio no se puede editar</h1>
        <p className="mt-4 leading-7 text-arena">Solo los borradores y los anuncios con cambios solicitados se pueden modificar.</p>
        <Link href={`/cuenta/anuncios/${id}/vista-previa`} className="mt-8 inline-flex min-h-12 items-center rounded-full bg-hueso px-5 text-base text-noche hover:bg-hueso/90">Abrir vista previa</Link>
      </section>
    );
  }

  const [{ data: categories }, { data: brands }, { data: models }, photos, pendingUploads, ownership, documentation, equipment, modifications, flaws, services, videos, receipts, detailPhotos, weights, decision] = await Promise.all([
    supabase.from("categories").select("id,name").eq("active", true).order("name"),
    supabase.from("brands").select("id,name").eq("active", true).order("name"),
    supabase.from("models").select("id,brand_id,name").eq("active", true).order("name"),
    getPrivateListingPhotos(id, viewer.id),
    getPendingListingPhotoUploads(id, viewer.id),
    supabase.from("listing_ownership_details").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_documentation").select("*").eq("listing_id", id).maybeSingle(),
    supabase.from("listing_equipment").select("*").eq("listing_id", id).order("sort_order"),
    supabase.from("listing_modifications").select("*").eq("listing_id", id).order("sort_order"),
    supabase.from("listing_flaws").select("*").eq("listing_id", id).order("sort_order"),
    supabase.from("listing_service_records").select("*").eq("listing_id", id).order("sort_order"),
    supabase.from("listing_videos").select("*").eq("listing_id", id).order("sort_order"),
    supabase.from("listing_service_receipts").select("service_id").eq("listing_id", id),
    supabase.from("listing_detail_photos").select("flaw_id,modification_id,media_id").eq("listing_id", id).order("sort_order"),
    // Pesos vigentes de BR-28: el asistente calcula con ellos el mismo puntaje que el servidor.
    getListingCompletenessWeights().catch(() => undefined),
    status === "changes_requested"
      ? supabase.from("listing_review_decisions").select("message").eq("listing_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const availablePhotoSlots = await getPrivateListingPhotoAvailability(id, viewer.id, photos?.length ?? 0);
  const modelCount = new Map<number, number>();
  for (const model of models ?? []) modelCount.set(model.brand_id, (modelCount.get(model.brand_id) ?? 0) + 1);

  const draft = draftFromRows(data, {
    ownership: ownership.data, documentation: documentation.data, equipment: equipment.data ?? [], modifications: modifications.data ?? [],
    flaws: flaws.data ?? [], services: services.data ?? [], videos: (videos.data ?? []).filter((row) => !row.storage_path),
    receipts: (receipts.data ?? []).map((row) => String(row.service_id)),
    detailPhotos: detailPhotos.data ?? [],
  });
  const wizardPhotos: WizardPhoto[] = (photos ?? []).map((photo) => ({
    id: photo.id, url: photo.signedUrl, width: photo.width, height: photo.height, isCover: photo.isCover, deletionPending: photo.deletionPending, shot: photo.shot ?? null,
  }));
  // Un ?paso= explícito también gana a la última tarjeta guardada en este navegador.
  const pasoPedido = PUBLISH_STEPS.find((step) => step.id === requestedStep)?.id;
  // ?paso= manda; si no, el paso guardado (`last_step`); un borrador anterior al asistente empieza en el 1.
  const initialStep = PUBLISH_STEPS.find((step) => step.id === requestedStep)?.id ?? PUBLISH_STEPS.find((step) => step.id === data.last_step)?.id;

  return (
    <AsistentePublicar tarjetaInicial={query.tarjeta ?? (pasoPedido ? TARJETA_DE_PASO[pasoPedido] : undefined)} data={{
      listingId: id,
      draft,
      photos: wizardPhotos,
      initialStep: initialStep ?? (1 as StepId),
      weights,
      availablePhotoSlots,
      pendingUploads: pendingUploads ?? [],
      brands: brands ?? [],
      models: models ?? [],
      categories: categories ?? [],
      popularBrandIds: [...modelCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([brandId]) => brandId),
      hasPublicUsername: Boolean(viewer.username),
      canDelete: DELETABLE_LISTING_STATUSES.includes(status as (typeof DELETABLE_LISTING_STATUSES)[number]),
      reviewNote: (decision.data as { message?: string | null } | null)?.message ?? null,
      video: (() => { const row = (videos.data ?? []).find((item) => item.storage_path); return row ? { id: String(row.id), status: String(row.status) } : null; })(),
    }} />
  );
}
