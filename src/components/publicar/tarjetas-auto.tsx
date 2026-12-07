"use client";

import { Check, ChevronRight } from "lucide-react";
import { useState } from "react";
import { focusRing } from "@/components/ui/styles";
import type { CampoFicha } from "@/lib/captura/a-br28";
import { ASIENTOS } from "@/lib/captura/contrato-br31";
import { modelos as modelosDelLector } from "@/lib/captura/lector";
import { BODY_STYLES, DRIVETRAINS, FUEL_TYPES, TRANSMISSIONS } from "@/lib/listing-validation";
import { MEXICAN_STATES } from "@/lib/mexican-states";
import { TARJETA_DE_CAMPO } from "@/lib/publicar/tarjetas";
import { cn } from "@/lib/utils";
import { Campo, Encabezado, Lista, Nota, Numero, Par, Selector, Texto } from "./piezas";
import type { Asistente } from "./tipos";

const IDEAS = ["Cómo llegó a ti", "Cuántos dueños ha tenido", "Para qué lo usas", "Qué le has hecho", "Qué detalles tiene", "Por qué lo vendes"];
const opciones = (lista: readonly string[]) => lista.map((value) => [value, value] as const);
const ANIO = new Date().getFullYear();
const ANIOS = Array.from({ length: 97 }, (_, i) => String(ANIO + 1 - i)).map((y) => [y, y] as const);

export function TarjetaHola() {
  const pasos = [["1", "Cuéntanos de tu auto", "Un párrafo y llenamos casi todo"], ["2", "Sube tus fotos", "Todas de una vez"], ["3", "Completa lo que falte", "Solo lo que no sepamos"]];
  return (
    <>
      <Encabezado antetitulo="Nuevo anuncio" titulo="Armemos la ficha de tu auto">
        Unas cuantas tarjetas, una pregunta a la vez. Lo que nos cuentes al principio llena el resto solo, y lo puedes dejar a medias: se guarda mientras avanzas.
      </Encabezado>
      <ol className="my-1.5 grid gap-2.5">
        {pasos.map(([n, t, s]) => (
          <li key={n} className="flex items-center gap-2.5 rounded-[0.875rem] border border-linea bg-[#171512] px-3.5 py-3">
            <span className="etiqueta w-5.5 text-acento">{n}</span>
            <span className="flex-1">{t}<small className="block text-[0.8125rem] text-arena">{s}</small></span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function TarjetaCuenta({ ctx }: { ctx: Asistente }) {
  const { texto, setTexto } = ctx;
  const agregarIdea = (idea: string) => {
    const v = texto.replace(/\s+$/, "");
    const next = `${v ? v + (/[.!?]$/.test(v) ? " " : ". ") : ""}${idea}: `;
    setTexto(next);
    requestAnimationFrame(() => { const t = document.getElementById("cuenta-texto") as HTMLTextAreaElement | null; t?.focus(); t?.setSelectionRange(next.length, next.length); });
  };
  return (
    <>
      <Encabezado antetitulo="Paso 1 · Tu auto" titulo="Cuéntanos de tu auto">
        Escribe como se lo contarías a un amigo: qué auto es, año, kilómetros, precio, dónde está, qué le has hecho. Nosotros acomodamos todo.
      </Encabezado>
      <label htmlFor="cuenta-texto" className="sr-only">Tu auto, en tus palabras</label>
      <textarea id="cuenta-texto" value={texto} onChange={(event) => setTexto(event.target.value)} maxLength={8000}
        placeholder="Es un Golf GTI 2017 estándar con 85 mil km, único dueño. Lo compré en agencia en San Pedro, tiene todos sus servicios…"
        className="min-h-55 w-full resize-none rounded-[1.125rem] border border-linea bg-[#171512] p-4 text-[1.0625rem] leading-[1.55] text-hueso placeholder:text-tabaco focus:border-acento/70 focus:shadow-[0_0_0_3px_rgb(236_131_64/0.15)] focus:outline-none" />
      <p className="etiqueta mt-2 text-right text-meta text-tabaco" aria-live="polite">{texto.trim() ? `${texto.trim().length} caracteres` : ""}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {IDEAS.map((idea) => (
          <button key={idea} type="button" onClick={() => agregarIdea(idea)}
            className={cn("min-h-9.5 rounded-full border border-dashed border-linea-fuerte px-3.25 text-sm text-arena hover:border-arena hover:text-hueso", focusRing)}>+ {idea}</button>
        ))}
      </div>
      <p className="mt-4 text-meta text-tabaco">No guardamos este texto: solo lo que acomodamos en la ficha.</p>
    </>
  );
}

/** Orden y nombre de las filas de «Esto entendimos». */
const FILAS: [CampoFicha, string][] = [
  ["brand", "Marca"], ["model", "Modelo"], ["variant", "Versión"], ["year", "Año"], ["mileage", "Kilometraje"], ["price", "Precio"],
  ["city", "Ciudad"], ["stateRegion", "Estado"], ["transmission", "Transmisión"], ["transmissionSpeeds", "Velocidades"], ["drivetrain", "Tracción"],
  ["bodyStyle", "Carrocería"], ["engine", "Motor"], ["fuelType", "Combustible"], ["exteriorColor", "Color"], ["interiorColor", "Interior"], ["asientos", "Asientos"],
  ["documentType", "Factura"], ["origin", "Origen"], ["plates", "Placas de"], ["taxes", "Tenencias"], ["knownOwners", "Dueños"], ["story", "Historia"],
];

export function TarjetaEntendimos({ ctx }: { ctx: Asistente }) {
  const { detectados, draft, notas } = ctx;
  const filas = FILAS.filter(([campo]) => detectados[campo]);
  const extra: [string, string][] = [];
  if (detectados.hasIssues) extra.push(["Detalles", draft.hasIssues ? `${draft.flaws.length} ${draft.flaws.length === 1 ? "detalle" : "detalles"}` : "Sin detalles"]);
  if (detectados.hasMods) extra.push(["Modificaciones", draft.hasMods ? `${draft.mods.length} ${draft.mods.length === 1 ? "modificación" : "modificaciones"}` : "Original"]);
  if (detectados.services) extra.push(["Servicios", `${draft.services.length} ${draft.services.length === 1 ? "registrado" : "registrados"}`]);
  if (detectados.equipment) extra.push(["Equipo", `${draft.equipment.length} ${draft.equipment.length === 1 ? "elemento" : "elementos"}`]);
  return (
    <>
      <Encabezado antetitulo="Paso 1 · Tu auto" titulo="Esto entendimos">
        Sacamos {filas.length + extra.length} datos de lo que escribiste. Toca cualquiera para corregirlo.
      </Encabezado>
      <Lista>
        {filas.map(([campo, etiqueta]) => (
          <button key={campo} type="button" onClick={() => ctx.ir(TARJETA_DE_CAMPO[campo] ?? "basico")}
            className={cn("flex min-h-14.5 w-full items-center gap-3 bg-[#171512] px-4 py-3.5 text-left", focusRing, "focus-visible:-outline-offset-2")}>
            <span className="w-[7.4rem] shrink-0 text-sm text-arena">{etiqueta}</span>
            <span className="min-w-0 flex-1 truncate text-base">{campo === "story" ? "Un borrador con tu texto" : detectados[campo]!.valor}</span>
            <ChevronRight className="size-4 text-tabaco" aria-hidden="true" />
          </button>
        ))}
        {extra.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex min-h-14.5 items-center gap-3 bg-[#171512] px-4 py-3.5">
            <span className="w-[7.4rem] shrink-0 text-sm text-arena">{etiqueta}</span>
            <span className="flex-1 text-base">{valor}</span>
            <Check className="size-4 text-exito" aria-label="Listo" />
          </div>
        ))}
      </Lista>
      {notas.map((nota) => <Nota key={nota}>{nota}</Nota>)}
    </>
  );
}

export function TarjetaBasico({ ctx }: { ctx: Asistente }) {
  const { draft, set, data, detectados } = ctx;
  const [marcaLibre, setMarcaLibre] = useState(Boolean(draft.customBrand));
  const marca = draft.customBrand || data.brands.find((item) => item.id === draft.brandId)?.name || "";
  const catalogo = data.models.filter((item) => item.brand_id === draft.brandId);
  const sugerencias = [...new Set([...catalogo.map((item) => item.name), ...(marca ? modelosDelLector(marca) : [])])];
  const modelo = draft.customModel || data.models.find((item) => item.id === draft.modelId)?.name || "";
  const completos = Boolean(marca && modelo && draft.year);

  const elegirMarca = (value: string) => {
    if (value === "__otra") { setMarcaLibre(true); set({ brandId: null, customBrand: "", modelId: null, customModel: "" }); return; }
    set({ brandId: value ? Number(value) : null, customBrand: "", modelId: null, customModel: "" });
  };
  const escribirModelo = (value: string) => {
    const enCatalogo = catalogo.find((item) => item.name.toLowerCase() === value.trim().toLowerCase());
    set(enCatalogo ? { modelId: enCatalogo.id, customModel: "" } : { modelId: null, customModel: value });
  };

  return (
    <>
      <Encabezado antetitulo="Paso 3 · Lo básico" titulo={completos ? "Confirma lo básico" : "¿Qué auto es?"}>Esto es lo mínimo para publicar.</Encabezado>
      <div className="grid gap-3.5">
        <Campo etiqueta="Marca" obligatorio detectado={Boolean(detectados.brand)} htmlFor="b-marca">
          {marcaLibre
            ? <Texto id="b-marca" valor={draft.customBrand} onCambio={(customBrand) => set({ customBrand, brandId: null })} placeholder="Escribe la marca" detectado={Boolean(detectados.brand)} />
            : <Selector id="b-marca" valor={draft.brandId ? String(draft.brandId) : ""} onCambio={elegirMarca} otra="Otra…" detectado={Boolean(detectados.brand)}
              opciones={[...data.brands].sort((a, b) => a.name.localeCompare(b.name, "es")).map((item) => [String(item.id), item.name] as const)} />}
        </Campo>
        <Campo etiqueta="Modelo" obligatorio detectado={Boolean(detectados.model)} htmlFor="b-modelo">
          <Texto id="b-modelo" valor={modelo} onCambio={escribirModelo} list="b-modelos" disabled={!marca} detectado={Boolean(detectados.model)}
            placeholder={marca ? "Escribe o elige" : "Primero elige la marca"} />
          <datalist id="b-modelos">{sugerencias.map((name) => <option key={name} value={name} />)}</datalist>
        </Campo>
        <Par>
          <Campo etiqueta="Año" obligatorio detectado={Boolean(detectados.year)} htmlFor="b-anio">
            <Selector id="b-anio" valor={draft.year ? String(draft.year) : ""} onCambio={(v) => set({ year: v ? Number(v) : null })} opciones={ANIOS} detectado={Boolean(detectados.year)} />
          </Campo>
          <Campo etiqueta="Versión" detectado={Boolean(detectados.variant)} htmlFor="b-version">
            <Texto id="b-version" valor={draft.variant} onCambio={(variant) => set({ variant })} placeholder="GTI, Turbo…" detectado={Boolean(detectados.variant)} />
          </Campo>
        </Par>
        <Campo etiqueta="Kilometraje" obligatorio detectado={Boolean(detectados.mileage)} htmlFor="b-km">
          <Numero id="b-km" valor={draft.mileage} onCambio={(mileage) => set({ mileage })} unidad={draft.mileageUnit === "mi" ? "millas" : "km"}
            onUnidad={() => set({ mileageUnit: draft.mileageUnit === "mi" ? "km" : "mi" })} detectado={Boolean(detectados.mileage)} />
        </Campo>
        <Campo etiqueta="Precio" obligatorio detectado={Boolean(detectados.price)} htmlFor="b-precio">
          <Numero id="b-precio" valor={draft.priceMxn} onCambio={(priceMxn) => set({ priceMxn })} unidad="MXN" detectado={Boolean(detectados.price)} />
        </Campo>
        <Par>
          <Campo etiqueta="Ciudad" obligatorio detectado={Boolean(detectados.city)} htmlFor="b-ciudad">
            <Texto id="b-ciudad" valor={draft.city} onCambio={(city) => set({ city })} placeholder="Monterrey" detectado={Boolean(detectados.city)} autoComplete="address-level2" />
          </Campo>
          <Campo etiqueta="Estado" obligatorio detectado={Boolean(detectados.stateRegion)} htmlFor="b-estado">
            <Selector id="b-estado" valor={draft.stateRegion} onCambio={(stateRegion) => set({ stateRegion })} opciones={opciones(MEXICAN_STATES)} detectado={Boolean(detectados.stateRegion)} />
          </Campo>
        </Par>
        {ctx.serverErrors.brand || ctx.serverErrors.model ? <p role="alert" className="text-nota text-peligro">{ctx.serverErrors.brand ?? ctx.serverErrors.model}</p> : null}
      </div>
    </>
  );
}

const VELOCIDADES = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => [String(n), `${n} velocidades`] as const);

export function TarjetaTecnica({ ctx }: { ctx: Asistente }) {
  const { draft, set, detectados, br31, setBr31 } = ctx;
  const d = (campo: CampoFicha) => Boolean(detectados[campo]);
  return (
    <>
      <Encabezado antetitulo="Paso 4 · Técnica" titulo="Lo que trae por dentro">Ayuda a que lo encuentren en los filtros. Elige lo que sepas.</Encabezado>
      <div className="grid gap-3.5">
        <Par>
          <Campo etiqueta="Transmisión" obligatorio detectado={d("transmission")} htmlFor="t-trans">
            <Selector id="t-trans" valor={draft.transmission} onCambio={(transmission) => set({ transmission })} opciones={opciones(TRANSMISSIONS)} detectado={d("transmission")} />
          </Campo>
          <Campo etiqueta="Velocidades" detectado={d("transmissionSpeeds")} htmlFor="t-vel">
            <Selector id="t-vel" valor={draft.transmissionSpeeds ? String(draft.transmissionSpeeds) : ""} onCambio={(v) => set({ transmissionSpeeds: v ? Number(v) : null })} opciones={VELOCIDADES} detectado={d("transmissionSpeeds")} />
          </Campo>
        </Par>
        <Campo etiqueta="Motor" detectado={d("engine")} htmlFor="t-motor">
          <Texto id="t-motor" valor={draft.engine} onCambio={(engine) => set({ engine })} placeholder="2.0 L turbo, 4 cilindros" detectado={d("engine")} />
        </Campo>
        <Par>
          <Campo etiqueta="Combustible" detectado={d("fuelType")} htmlFor="t-comb">
            <Selector id="t-comb" valor={draft.fuelType} onCambio={(fuelType) => set({ fuelType })} opciones={opciones(FUEL_TYPES)} detectado={d("fuelType")} />
          </Campo>
          <Campo etiqueta="Tracción" detectado={d("drivetrain")} htmlFor="t-trac">
            <Selector id="t-trac" valor={draft.drivetrain} onCambio={(drivetrain) => set({ drivetrain })} opciones={opciones(DRIVETRAINS)} detectado={d("drivetrain")} />
          </Campo>
        </Par>
        <Par>
          <Campo etiqueta="Carrocería" detectado={d("bodyStyle")} htmlFor="t-carr">
            <Selector id="t-carr" valor={draft.bodyStyle} onCambio={(bodyStyle) => set({ bodyStyle })} opciones={opciones(BODY_STYLES)} detectado={d("bodyStyle")} />
          </Campo>
          {ctx.data.categories.length ? (
            <Campo etiqueta="Categoría" htmlFor="t-cat">
              <Selector id="t-cat" valor={draft.categoryId === null ? "" : String(draft.categoryId)} onCambio={(v) => set({ categoryId: v ? Number(v) : null })}
                opciones={ctx.data.categories.map((item) => [String(item.id), item.name] as const)} />
            </Campo>
          ) : null}
        </Par>
        <Campo etiqueta="Color exterior" detectado={d("exteriorColor")} htmlFor="t-cext">
          <Texto id="t-cext" valor={draft.exteriorColor} onCambio={(exteriorColor) => set({ exteriorColor })} placeholder="Blanco perla" detectado={d("exteriorColor")} />
        </Campo>
        <Par>
          <Campo etiqueta="Color interior" detectado={d("interiorColor")} htmlFor="t-cint">
            <Texto id="t-cint" valor={draft.interiorColor} onCambio={(interiorColor) => set({ interiorColor })} placeholder="Negro" detectado={d("interiorColor")} />
          </Campo>
          {/* TODO(BR-31): material de los asientos, sin columna todavía; vive en este navegador. */}
          <Campo etiqueta="Asientos" detectado={d("asientos")} htmlFor="t-asientos">
            <Selector id="t-asientos" valor={br31.asientos ?? ""} onCambio={(v) => setBr31({ asientos: v as typeof br31.asientos })} opciones={ASIENTOS} detectado={d("asientos")} />
          </Campo>
        </Par>
      </div>
    </>
  );
}
