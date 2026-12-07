# Captura guiada de anuncios · sin IA

Spec del flujo de publicar con fotos guiadas, carga en lote y lector de texto local. No usa APIs de pago ni servicios externos: todo corre en el dispositivo.

Referencia viva: Preparador de anuncios (artefacto) — mismo lector y mismo etiquetador.

## Archivos

| Archivo | Qué es |
|---|---|
| `lector.js` | Lector por reglas, `DRVNLector.leer(texto)`. JS puro, sin dependencias, UMD (navegador o `require`). Portarlo a `lib/captura/lector.ts` conservando la API y los resultados. |
| `lector.casos.json` | 6 anuncios de ejemplo con lo que el lector debe devolver hoy. Base de los tests; agregar casos reales cuando lleguen reportes de calibración. |

### Salida de `leer(texto)`

```
{
  campos: { marca, modelo, version, anio, km, unidad, precio, ciudad, estado, transmision, velocidades,
            traccion, carroceria, cilindros, config, litros, aspiracion, colorExt, colorInt, volante,
            factura, origen, emplacado, tenencias }  // cada uno { v: valor, s: fragmento original | null }
  servicios: [{ fecha 'YYYY-MM-DD'|null, odometro|null, descripcion, comprobante true|null }],
  problemas: { tiene true|false|null, items: [{ tipo, descripcion }], s },
  mods:      { tiene true|false|null, items: [{ tipo, descripcion }], s },
  historia: string|null,   // texto del vendedor sin precio, teléfono, emojis ni llamados a inbox
  notas: [string]          // avisos sin campo: dueños, precio en dólares, negociable, origen extranjero
}
```

Valores de enums: `transmision` manual|automatica · `traccion` trasera|delantera|integral|4x4 · `carroceria` Coupé|Sedán|Convertible|Hatchback|SUV|Pickup|Wagon · `config` L|V|boxer|rotativo|electrico · `aspiracion` NA|turbo|biturbo|supercargado|hibrido|electrico · `factura` original|refactura|carta_factura · `origen` nacional|importado_legalizado|regularizado · `tenencias` si|no · `tipo` de problema/mod: Motor, Suspensión, Rines y llantas, Frenos, Escape, Carrocería, Interior, Electrónica, Tren motriz, Otro. Mapear a los valores de BR-28 en un adaptador, no dentro del lector.

## Flujo (móvil primero)

### 1 · Fotos
- **Celular, «Tomar fotos»:** cámara dentro del sitio (`getUserMedia`, cámara trasera, HTTPS) con silueta guía por toma: Frente ¾ → Perfil → Trasera → Interior → Tablero con km → Motor, luego «Extras» libres. La toma queda asignada por el paso en que se tomó. Saltar toma permitido. Si la cámara no está disponible o el usuario la niega, caer a selección de galería sin mensaje de error alarmante.
- **Celular, «Elegir de galería»:** `<input type=file accept="image/*" multiple>`, lote.
- **Escritorio, «Subir fotos»:** arrastrar o elegir varias; lote.
- Proceso de lote: redimensionar en el cliente a 2400 px lado mayor (JPEG 0.88) con 3 trabajos en paralelo y contador «Cargando 4 de 12». Miniatura de 768 px para la interfaz. HEIC que no abra: aviso «cámbiala a JPG», sin bloquear.
- **Etiquetador:** al terminar un lote, abrir con la primera foto sin toma: foto grande, chips de toma (las 6 mínimas + Llantas, Detalle, Defecto, Otra), al tocar un chip avanza a la siguiente; marcar portada ahí mismo; flechas de teclado en escritorio. Cada miniatura muestra su toma y abre el etiquetador al tocarla.
- Ordenar por arrastre; portada = primera por defecto; por omisión Frente ¾ si existe.
- **Revisión local de calidad (solo avisos, nunca bloquea):** lado mayor < 1200 px; brillo medio bajo; foto movida por varianza del Laplaciano sobre miniatura de 256 px en gris (calibrar umbral con 5 fotos nítidas y 5 movidas; documentar el valor). Mostrar el aviso en la miniatura.

### 2 · «Pega tu descripción» (opcional)
- Un textarea y botón **Leer**. Llama a `leer()` y vuelca en el formulario **solo campos vacíos**.
- Cada campo llenado lleva el chip **DETECTADO** (naranja, DM Mono 9px) y borde acento tenue; se quita cuando el usuario edita ese campo. Tooltip / línea pequeña con el fragmento `s`.
- Bloque «Lo que leí»: lista campo · valor · fragmento, y `notas` como avisos.
- `historia` del lector se ofrece como borrador marcado DETECTADO; el usuario la reescribe.
- Si no se reconoce nada: «No encontré datos; llena la ficha abajo.»

### 3 · Ficha
- Mínimos BR-28 primero, luego «Completa para subir tu puntaje». Puntaje en vivo con `getListingReadiness` / `getListingCompleteness`.
- Historia guiada opcional: 5 preguntas cortas (cómo llegó a ti, cuántos dueños, uso, qué le has hecho, por qué lo vendes) y «Armar borrador» con plantilla en primera persona usando solo las respuestas. Contador hacia 120.

### Metadatos de captura (para calibrar el lector)
Al guardar borrador, enviar `capture_meta`: `{ lector_version, campos_detectados: { campo: valor_detectado }, campos_corregidos: [campo], tomas_por_camara: n, tomas_etiquetadas_a_mano: n }`. No guardar el texto pegado completo en producción salvo que el usuario lo deje como historia.

## Estilo
Cromo V5. Botones secundarios y textos sin contorno en móvil. Objetivos táctiles de 44 px, inputs de 16 px. Sin copy que mencione IA: es «Leer», no «Detectar con IA».

## Calibración del aviso de foto movida

- **Umbral:** `UMBRAL_MOVIDA = 450` (`src/lib/captura/calidad.ts`): varianza del Laplaciano de 4 vecinos sobre la miniatura en gris de 256 px.
- **Método:** se mide con el mismo código que corre en el teléfono (`src/lib/captura/analizar.ts`), dentro de Chromium, con `scripts/captura/calibrar-movida.mts`. La reducción usa `imageSmoothingQuality = "high"`: sin filtro, el submuestreo agrega bordes falsos y una foto movida parece nítida. Medir con otra herramienta (por ejemplo `sharp`) da otros valores, así que el umbral solo vale para este código.
- **Muestras:** 10 fotos de un VW Golf Mk7 de Wikimedia Commons (CC BY-SA 4.0, Dinkun Chen). Se usaron 5 tal cual como nítidas y 5 con un barrido diagonal del 2.5 % del ancho, que simula la mano moviéndose al disparar.

| Grupo | Nitidez (varianza) |
|---|---|
| Nítidas | 831, 2058, 2136, 2352, 3256 |
| Movidas | 150, 166, 184, 206, 289 |

- **Por qué 450:** queda en el hueco entre los dos grupos: es 1.6 veces la movida más alta y la nítida más baja es 1.8 veces el umbral.
- **Pendiente:** recalibrar con 5 fotos movidas reales de teléfono cuando lleguen reportes; las de esta tabla son simuladas. Una foto muy oscura no se acusa también de movida.
- **Otros avisos:** resolución baja si el lado mayor mide menos de 1200 px; muy oscura si el brillo medio es menor a 60 de 255.
