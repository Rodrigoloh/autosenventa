import { getListingCompleteness, getListingReadiness } from "@/lib/listing-quality";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ListingForm } from "@/components/listing-form";
import { ListingPhotoManager } from "@/components/listing-photo-manager";
import { ListingPhotoUploader } from "@/components/listing-photo-uploader";
import { ListingSubmissionPanel } from "@/components/listing-submission-panel";
import { RichListingForm } from "@/components/rich-listing-form";
import { PendingPhotoUploads } from "@/components/pending-photo-uploads";
import { requireUser } from "@/lib/auth";
import { getPendingListingPhotoUploads, getPrivateListingPhotoAvailability, getPrivateListingPhotos } from "@/lib/listing-media";
import { EDITABLE_LISTING_STATUSES } from "@/lib/listing-validation";
import { createClient } from "@/lib/supabase/server";
import { StatusLabel } from "@/components/status-label";
import type { ListingStatus } from "@/lib/constants";

export const dynamic = "force-dynamic";

const listingFields = "id,seat_material,insurance_coverage,brand_text,model_text,has_known_issues,has_modifications,category_id,brand_id,model_id,variant,year,city,state_region,price_mxn,mileage_km,exterior_color,interior_color,body_style,transmission,drivetrain,fuel_type,engine,owner_description,ownership_history,maintenance_history,modifications,known_issues,sale_reason,status";

export default async function EditListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ rich?: string }> }) {
  const viewer = await requireUser();
  const result = (await searchParams).rich;
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("listings").select(listingFields).eq("id", id).eq("owner_id", viewer.id).maybeSingle();
  if (!data) notFound();

  const status = data.status as ListingStatus;
  if (!EDITABLE_LISTING_STATUSES.includes(status as (typeof EDITABLE_LISTING_STATUSES)[number])) {
    return (
      <section className="max-w-2xl border-y py-12">
        <StatusLabel status={status} />
        <h1 className="mt-3 text-4xl titulo">Este anuncio no se puede editar</h1>
        <p className="mt-4 leading-7 text-arena">Sólo los borradores y los anuncios con cambios solicitados admiten modificaciones del propietario.</p>
        <Link href={`/cuenta/anuncios/${id}/vista-previa`} className="mt-8 inline-flex bg-hueso px-5 py-3 text-sm font-bold text-noche hover:bg-hueso/90 rounded-full">Abrir vista previa</Link>
      </section>
    );
  }

  const [{ data: categories }, { data: brands }, { data: models }, photos, pendingUploads, ownership, documentation, equipment, modifications, flaws, serviceRecords, includedItems, videos] = await Promise.all([
    supabase.from("categories").select("id,name").eq("active", true).order("name"),
    supabase.from("brands").select("id,name").eq("active", true).order("name"),
    supabase.from("models").select("id,brand_id,name").eq("active", true).order("name"),
    getPrivateListingPhotos(id, viewer.id),
    getPendingListingPhotoUploads(id, viewer.id),
    supabase.from("listing_ownership_details").select("*").eq("listing_id",id).maybeSingle(),
    supabase.from("listing_documentation").select("*").eq("listing_id",id).maybeSingle(),
    supabase.from("listing_equipment").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_modifications").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_flaws").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_service_records").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_included_items").select("*").eq("listing_id",id).order("sort_order"),
    supabase.from("listing_videos").select("*").eq("listing_id",id).order("sort_order"),
  ]);
  const readiness = status === "draft" || status === "changes_requested"
    ? await supabase.rpc("get_listing_submission_readiness", { target_listing_id: id })
    : { data: [] as string[] };
  const quality=await getListingCompleteness(id);const detailedReadiness=await getListingReadiness(id);
  const receipts=await supabase.from("listing_service_receipts").select("service_id").eq("listing_id",id);
  const availablePhotoSlots = EDITABLE_LISTING_STATUSES.includes(status as (typeof EDITABLE_LISTING_STATUSES)[number])
    ? await getPrivateListingPhotoAvailability(id, viewer.id, photos?.length ?? 0)
    : 0;

  return (
    <section>
      <div className="border-b pb-7">
        <StatusLabel status={status} />
        <h1 className="mt-3 text-4xl titulo">Datos del vehículo</h1>
        <p className="mt-3 max-w-2xl leading-7 text-arena">Guarda tu avance cuando quieras. El anuncio sigue siendo privado y su estado no cambiará.</p>
      </div>
      <div className="mt-10 space-y-8">
        <PendingPhotoUploads uploads={pendingUploads} />
        <ListingPhotoUploader listingId={id} initialAvailableSlots={availablePhotoSlots} />
        <ListingPhotoManager
          key={(photos ?? []).map((photo) => `${photo.id}:${photo.sortOrder}:${photo.isCover}`).join("|")}
          listingId={id}
          initialPhotos={photos ?? []}
          remainingSlots={availablePhotoSlots}
        />
      </div>
      {status === "draft" || status === "changes_requested" ? <ListingSubmissionPanel listingId={id} readinessCodes={(readiness.data as string[] | null) ?? []} /> : null}
      <section className="my-8 border p-5"><h2 className="text-xl">Puntaje de ficha: {quality.score}/100</h2><p>Completar más información es opcional y no certifica el estado del vehículo.</p><ul>{quality.breakdown.map(item=><li key={item.key}>{item.label}: {item.earned}/{item.points}{item.hint?` — ${item.hint}`:""}</li>)}</ul><h3 className="mt-4">Requisitos por paso</h3><ul>{detailedReadiness.items.map(item=><li key={item.key}>{item.step} · {item.level==="required"?"Obligatorio":"Recomendado"} · {item.label}: {item.satisfied?"Completo":item.hint}</li>)}</ul></section>
      <ListingForm listing={data} categories={categories ?? []} brands={brands ?? []} models={models ?? []} />
      {result === "error" ? <p role="alert">No se pudo guardar la ficha. Los datos anteriores se conservaron. Revisa los valores e intenta de nuevo.</p> : result === "saved" ? <p role="status">Ficha enriquecida guardada.</p> : null}
      <RichListingForm listingId={id} data={{has_known_issues:data.has_known_issues,has_modifications:data.has_modifications,receipts:receipts.data??[],ownership:ownership.data,documentation:documentation.data,equipment:equipment.data??[],modifications:modifications.data??[],flaws:flaws.data??[],serviceRecords:serviceRecords.data??[],includedItems:includedItems.data??[],videos:videos.data??[]}} />
    </section>
  );
}
