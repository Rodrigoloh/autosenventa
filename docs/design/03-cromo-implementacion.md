# Cromo: implementación de la Fase 1

- **Fecha:** 2026-11-30
- **Especificación:** [02-direccion-cromo.md](02-direccion-cromo.md)
- **Estado:** Fase 1 aprobada, con los cambios de la Fase 1.5 que aparecen a continuación

## Fase 2B: detalle del auto

- **Estructura:** la portada, la columna de resumen y el contenido son un solo DOM. En móvil van en ese orden y la barra de precio queda fija al final del artículo. En escritorio, la portada y el contenido ocupan dos tercios, y la columna (nombre, precio, vendedor y «Antes de ir a verlo») queda fija a la derecha **solo si la ventana mide al menos 800 px de alto** (`columna-fija`); si no, se desplaza con la página para no cortar su contenido.
- **Orden del contenido:** Galería (sin la portada; se omite con una sola foto), Videos, Su historia, Bitácora, Lo que debes saber, La ficha, Quién lo vende (solo móvil) y Comentarios.
- **Datos repetidos:** primero lo estructurado; debajo, el texto libre como «En palabras del propietario». Mantenimiento va en la bitácora; problemas conocidos y modificaciones, en «Lo que debes saber»; historia de propiedad y motivo de venta, en «Su historia».
- **Secciones vacías:** se ocultan, incluida La ficha cuando no tiene filas. «Antes de ir a verlo» siempre muestra sus tres filas.
- **Se quitó «Lo más importante»:** repetía datos que ahora están bajo el precio y en la ficha.
- **Visor:** ahora es un componente propio que se abre con el evento `drvn:open-photo`, con las mismas etiquetas, teclado y gesto táctil. La galería de vendedor y staff no cambió.
- **Pendiente:** «Leer completa» para historias largas, la cita del dueño (BR-14), la fecha de publicación (BR-15) y el contacto real (BR-01).

## Cambios de la Fase 1.5

- **Tarjetas:** usan 4:3. El formato 4:5 (`format="editorial"`) es solo para espacios editoriales.
- **Detalle móvil:** usa 4:3 si la portada es horizontal o no hay fotos, y unos 440 px de alto si es vertical. La orientación se obtendrá del ancho y alto de la foto, que ya llegan a la página.
- **Ficha:** los valores de más de 14 caracteres usan Inter Tight y se omiten las filas sin dato. Si no hay ninguno, aparece «El propietario aún no completa la ficha.»
- **Datos:** el número de anuncio (BR-13) se quitó del diseño. La cita del dueño (BR-14) está aprobada, pero se omite hasta que exista el campo.
- **Sitio real:** se actualizaron la marca, el logo provisional, el acceso al registro, el idioma, los textos sobre lo declarado y el contraste. **La estructura y los colores de cada página se migran en su fase.**

En «Antes de ir a verlo», las filas «Sin información» se mantienen: ahí la falta de datos sí ayuda a decidir.

Las capturas actuales de `/dev/ui` y las del sitio antes y después están en [capturas/fase-1.5](capturas/fase-1.5). Las secciones siguientes describen el cierre de la Fase 1, salvo donde se indica.

## Qué se conservó y qué se rehízo

| Área | Resultado |
|---|---|
| Corrección de capas CSS | Se conservó completa |
| Comportamiento de las primitivas, accesibilidad y movimiento reducido | Se conservaron |
| Carga de fuentes desde el repo | Se conservó el método y se reemplazaron los archivos |
| Pruebas de tokens | Se conservaron las tres, con los pares de color nuevos |
| Estructura y demos de `/dev/ui` | Se conservaron |
| Colores, escala tipográfica, radios y sombras | Se rehicieron |
| Estilos de las primitivas | Se rehicieron |
| `Button` | Se quitó la variante `inverse` y se agregó `accent` |
| `Badge` | Se quitaron los tonos de historia y defectos; esa información va en «Antes de ir a verlo» |
| Muestras de tarjeta y detalle | Se reemplazaron por patrones reutilizables |
| Utilidad `sobre-tinta` | Se eliminó, porque toda la app será oscura |

Los patrones están en `src/components/patterns/`. No consultan datos y las páginas públicas todavía no los usan. Los años sin información de la bitácora se calculan en `src/lib/timeline.ts`, con pruebas.

## Contraste real

Valores calculados con la fórmula de WCAG. «—» indica un par que no se usa.

| Texto | `noche` | `carbon` | `grafito` |
|---|---:|---:|---:|
| `hueso` | 15.18 | 13.97 | 12.78 |
| `arena` | 8.79 | 8.08 | 7.39 |
| `tabaco` | 5.17 | 4.75 | **4.35, no usar** |
| `acento` | 6.33 | 5.82 | 5.32 |
| `exito` | 9.68 | 8.91 | 8.15 |
| `aviso` | 10.29 | 9.47 | 8.66 |
| `peligro` | 8.42 | 7.75 | 7.09 |

| Otros pares | Contraste | Mínimo |
|---|---:|---:|
| Texto `noche` sobre `hueso` (botón primario) | 15.18 | 4.5 |
| Texto `noche` sobre `acento` | 6.33 | 4.5 |
| Texto `noche` sobre `peligro` (al pasar el cursor) | 8.42 | 4.5 |
| `exito`, `aviso` y `peligro` sobre su fondo suave | 7.99, 8.40 y 7.07 | 4.5 |
| `borde-control` sobre `noche` y `carbon` | 4.03 y 3.70 | 3 |
| `linea-fuerte` sobre `noche` y `carbon` | **1.59 y 1.47** | No cumple como borde de campos |
| Acentos alternativos sobre `noche`: salvia y arena dorada | 8.75 y 9.58 | 4.5 |

También se midieron los 263 textos visibles de `/dev/ui` a 320, 390 y 1440 px. No se encontraron fallas y el valor más bajo fue **5.17:1**. La medición usa los colores de fondo de los elementos que contienen el texto. No incluye controles desactivados, textos de ejemplo de los campos, estados con el cursor encima ni diálogos cerrados. Tampoco considera fotos: el contador, al 90 % de opacidad, se midió sobre su marco.

Con una foto blanca detrás, el fondo de ese contador (`noche` al 90 %) sigue siendo muy oscuro y el texto `hueso` conserva un contraste alto. La maqueta usaba 80 %.

## Ajustes a la especificación

1. **Borde de campos:** se agregó `borde-control` (`#7A7368`), porque `linea-fuerte` no llega a 3:1. Los botones secundarios conservan `linea-fuerte`: su texto los identifica.
2. **Texto sobre `grafito`:** se usa `arena`, porque `tabaco` no llega a 4.5:1.
3. **Etiquetas:** el mínimo es 11 px para metadatos y 12 px para datos importantes. No se usa 10 px. En la bitácora, la fecha y el kilometraje usan `arena`.
4. **«Ver galería»:** mide 44 px de alto, no 40.
5. **Modelos largos:** si tienen más de 10 caracteres, bajan de 64 a 48 px.
6. **Barra fija:** el precio mide 22 px, no 24, para que los precios de siete cifras quepan a 360 px. A 320 px puede ocupar dos líneas.
7. **Altura de la foto:** es de 440 px, con un límite de 68 % del alto visible y un mínimo de 320 px. Así también funciona en pantallas bajas.
8. **Estados del sistema:** la especificación no incluía colores de éxito, aviso y error. Se agregaron tonos cálidos y sus fondos. Siempre llevan texto y, en los avisos, un icono.
9. **Datos faltantes:** «Antes de ir a verlo» tiene un tercer punto, con contorno discontinuo, para «Sin información». **No significa «sin defectos».**
10. **Fotos oscuras:** tienen un contorno interior `hueso` al 10 % para separarlas del fondo.

## Datos de las maquetas que todavía no existen

| Elemento | Estado | Mientras tanto |
|---|---|---|
| «Nº 047» | BR-13, descartada | Se quitó del diseño |
| Cita del propietario | No hay un campo específico; BR-14, aprobada | Se omite |
| «Hace 3 días» en el detalle | El detalle público no incluye la fecha; BR-15 | Se omite |
| Color en el inventario | Existe, pero falta en el catálogo; BR-15 | Se usa el año y, si existe, la versión |
| «Entregado nuevo en 1984» | No hay eventos libres con fecha | No se deduce del año del auto |
| Evento «Llega con su dueño actual» | Existe el año de inicio, pero no el kilometraje ni el texto | «Con su dueño actual» y «Km sin información». **El kilometraje de la muestra en `/dev/ui` es ilustrativo** |
| Próximo car meet | Eventos todavía es provisional | Se omite |

Los demás eventos de la bitácora vendrán de los servicios con fecha. Los que no tengan fecha seguirán en la lista de servicios.

## Riesgos por validar

- **Recortes (actualizado en la Fase 1.5):** con 4:3 se conserva cerca del 89 % del ancho de una foto de 3:2. El riesgo continúa en los espacios editoriales 4:5, que conservan cerca del 53 %, y en la portada 21:9. El encuadre (BR-12) ayuda, pero no evita el recorte.
- **Fotos reales:** por ahora no hay fotos disponibles. Las ilustraciones prueban proporciones, recortes y fotos oscuras, pero **no validan el tratamiento fotográfico**. Antes del lanzamiento hay que probar con fotos reales, incluidos autos oscuros y fotos de celular.
- **Lectura en staff:** se revisará en la Fase 5A. No se implementará otra variante sin aprobación.
- **Peso 300:** es más delgado y puede leerse peor en pantallas de baja densidad. Solo se usa en títulos y precios desde 22 px. Hay que probarlo en dispositivos físicos.

## Transición

Las páginas actuales usan las fuentes nuevas, pero conservan sus colores y estructura hasta migrarse. **Cuenta, staff y acceso siguen siendo claros por ahora.** Como Inter Tight llega hasta peso 600, sus títulos en `font-black` se ven menos pesados. El logo provisional está en `/dev/ui`. El encabezado cambiará en la Fase 1.5, junto con la marca y sus E2E.

## Capturas

Están en [capturas/cromo](capturas/cromo). En las capturas completas, la barra de precio aparece al final de cada ejemplo. En `barra-390.webp` se ve fija mientras la página se desplaza.
