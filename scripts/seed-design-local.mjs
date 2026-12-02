import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import pg from "pg";
import sharp from "sharp";

const folder = ".local-design";
const credentials = JSON.parse((await readFile(`${folder}/local-status.json`, "utf8")).replace(/^\uFEFF/, ""));
const api = new URL(credentials.API_URL);
const database = new URL(credentials.DB_URL);
if (api.origin !== "http://127.0.0.1:57321" || database.hostname !== "127.0.0.1" || database.port !== "57322") {
  throw new Error("Seed requires the dedicated local design stack.");
}
const key = credentials.SERVICE_ROLE_KEY ?? credentials.SECRET_KEY;
const admin = createClient(api.origin, key, { auth: { persistSession: false, autoRefreshToken: false } });
const connection = new pg.Client({ connectionString: database.href });
function checked(result) {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
function uuid(label) {
  const hex = createHash("sha256").update(`drvn-design-local:${label}`).digest("hex");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-8${hex.slice(17,20)}-${hex.slice(20,32)}`;
}
const names = ["vendedor", "comprador", "staffuno", "staffdos", "sinusername"];
const accounts = {};
const existing = checked(await admin.auth.admin.listUsers()).users;
for (const name of names) {
  const email = `${name}@design.example.test`;
  const password = randomBytes(18).toString("base64url");
  const previous = existing.find(user => user.email === email);
  const input = { password, email_confirm: true, user_metadata: name === "sinusername" ? {} : { username: name } };
  const { user } = checked(await (previous ? admin.auth.admin.updateUserById(previous.id, input) :
    admin.auth.admin.createUser({ email, ...input })));
  accounts[name] = { id: user.id, email, password };
}
await connection.connect();
try {
  await connection.query("begin");
  await connection.query("select set_config('app.role_change','allowed',true)");
  await connection.query("update public.profiles set role='staff' where id=any($1::uuid[])", [[accounts.staffuno.id, accounts.staffdos.id]]);
  const { rows: models } = await connection.query("select id,brand_id from public.models order by id limit 30");
  if (!models.length) throw new Error("The design stack needs the taxonomy seed.");
  const statuses = [...Array(26).fill("published"), "draft", "submitted", "in_review", "changes_requested", "approved", "paused", "rejected", "archived"];
  for (const [index, status] of statuses.entries()) {
    const id = uuid(`listing-${index}`);
    const model = models[index % models.length];
    await connection.query(`insert into public.listings(id,owner_id,brand_id,model_id,year,variant,title,status,price_mxn,mileage_km,city,state_region,published_at,owner_description,reviewer_id,review_started_at,submitted_at)
      values($1,$2,$3,$4,$5,$6,'Ejemplo ficticio',$7,$8,$9,$10,$11,$12,$13,$14,case when $14::uuid is not null then now() end,
        case when $7::public.listing_status <> 'draft' then now() end) on conflict(id) do nothing`, [
      id,accounts.vendedor.id,model.brand_id,model.id,1980+index,`Demo Diseño ${index+1}`,status,
      150000+index*25000,index%4 ? 12000*index : null,index%2 ? "Puebla" : "Guadalajara",
      index%2 ? "Puebla" : "Jalisco",["published","paused","archived"].includes(status) ? new Date(Date.now()-index*86400000) : null,
      index%3 ? "Vehículo ficticio para revisar tarjetas, especificaciones y conversación.".repeat(index%3) : null,
      status === "in_review" ? accounts.staffuno.id : null,
    ]);
    if (status !== "draft") {
      await connection.query(`insert into public.listing_submissions(id,listing_id,submitted_by,attest_owner_authorized,
        attest_information_truthful,attest_modifications_and_issues_disclosed,attest_legal_documentation,attestation_version)
        values($1,$2,$3,true,true,true,true,'v1') on conflict(id) do nothing`,
      [uuid(`submission-${index}`),id,accounts.vendedor.id]);
    }
    const count = index === 0 ? 8 : index === 26 ? 20 : index % 4 === 2 ? 0 : 1;
    for (let photo = 0; photo < count; photo++) {
      const mediaId = uuid(`photo-${index}-${photo}`);
      const path = `${id}/${mediaId}.webp`;
      const width = photo%3 === 1 ? 360 : 640;
      const height = photo%3 === 1 ? 480 : 360;
      const dark = photo%3 === 2;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice"><rect width="640" height="360" fill="${dark ? "#181d2a" : "#b1afb0"}"/><rect y="240" width="640" height="120" fill="#37363a"/><path d="M100 236l25-50 85-16 57-54h112l52 54 89 27 10 39z" fill="${dark ? "#382a25" : "#af3329"}"/><circle cx="200" cy="238" r="38" fill="#17161a"/><circle cx="455" cy="238" r="38" fill="#17161a"/></svg>`;
      const bytes = await sharp(Buffer.from(svg)).webp({ quality: 60 }).toBuffer();
      const uploaded = await admin.storage.from("listing-media").upload(path, bytes, { contentType:"image/webp", upsert:true });
      checked(uploaded);
      await connection.query(`insert into public.listing_media(id,listing_id,storage_path,media_type,mime_type,file_size_bytes,width,height,uploaded_by,sort_order,is_cover)
        values($1,$2,$3,'image','image/webp',$4,$5,$6,$7,$8,$9) on conflict(id) do nothing`,
      [mediaId,id,path,bytes.length,width,height,accounts.vendedor.id,photo,photo===0]);
    }
  }
  for (const [index, status] of ["published","published","hidden","published","removed","published"].entries()) {
    await connection.query(`insert into public.listing_comments(id,listing_id,author_id,parent_id,body,status,updated_at,deleted_at)
      values($1,$2,$3,$4,$5,$6,case when $7::integer=0 then now()+interval '1 second' else now() end,case when $6='removed' then now() end)
      on conflict(id) do nothing`, [uuid(`comment-${index}`),uuid("listing-0"),index%2?accounts.vendedor.id:accounts.comprador.id,
      index ? uuid(`comment-${index-1}`) : null,`Conversación ficticia, nivel ${index+1}`,status,index]);
  }
  await connection.query("insert into public.listing_comment_reports(comment_id,reporter_id,reason) values($1,$2,'spam') on conflict do nothing",
    [uuid("comment-2"),accounts.vendedor.id]);
  const listing = uuid("listing-0");
  await connection.query(`insert into public.listing_flaws(id,listing_id,category,title,description,photo_id) values
    ($1,$3,'cosmetic','Detalle de pintura','Defecto ficticio con fotografía',$4),
    ($2,$3,'other','Ruido menor','Defecto ficticio sin fotografía',null) on conflict(id) do nothing`,
  [uuid("flaw-0"),uuid("flaw-1"),listing,uuid("photo-0-0")]);
  await connection.query("insert into public.listing_service_records(id,listing_id,description) values($1,$2,'Servicio de ejemplo') on conflict(id) do nothing",
    [uuid("service"),listing]);
  await connection.query(`insert into public.listing_videos(id,listing_id,type,external_url,status)
    values($1,$2,'walkaround','https://www.youtube.com/watch?v=DRVNExample','ready') on conflict(id) do nothing`,
  [uuid("video"),listing]);
  for (const [index, state] of ["approved","draft","submitted","in_review","changes_requested","rejected","approved"].entries()) {
    const id=uuid(`spot-${index}`);
    const revision=uuid(`revision-${index}`);
    await connection.query("insert into public.spots(id,owner_id,slug,hidden) values($1,$2,$3,$4) on conflict(id) do nothing",
      [id,accounts.vendedor.id,`spot-demo-${index+1}`,index===6]);
    await connection.query(`insert into public.spot_revisions(id,spot_id,status,title,description,category,city,region,reviewer_id)
      values($1,$2,$3,$4,'Lugar ficticio para probar Diseño','track','Puebla','Puebla',$5) on conflict(id) do nothing`,
      [revision,id,state,`Spot ficticio ${index+1}`,state==="in_review"?accounts.staffuno.id:null]);
    if(state==="approved") await connection.query("update public.spots set published_revision_id=coalesce(published_revision_id,$2) where id=$1",[id,revision]);
  }
  await connection.query(`insert into public.spot_revisions(id,spot_id,status,title,description,category,city,region)
    values($1,$2,'submitted','Propuesta pendiente','Cambio ficticio','track','Puebla','Puebla') on conflict(id) do nothing`,
    [uuid("revision-pending"),uuid("spot-0")]);
  await connection.query("insert into public.spot_reports(spot_id,reporter_id,reason) values($1,$2,'incorrect') on conflict do nothing",
    [uuid("spot-0"),accounts.comprador.id]);
  await connection.query("commit");
} catch(error) {
  await connection.query("rollback");
  throw error;
} finally {
  await connection.end();
}
await writeFile(".env.design.local", [
  `NEXT_PUBLIC_SUPABASE_URL=${api.origin}`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${credentials.ANON_KEY ?? credentials.PUBLISHABLE_KEY}`,
  "NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000",
  `SUPABASE_SERVICE_ROLE_KEY=${key}`,
  ...Object.entries(accounts).flatMap(([name, account]) => [
    `DESIGN_${name.toUpperCase()}_EMAIL=${account.email}`,
    `DESIGN_${name.toUpperCase()}_PASSWORD=${account.password}`,
  ]), "",
].join("\n"), { mode: 0o600 });
console.log("Design seed completed. Credentials saved in .env.design.local.");
