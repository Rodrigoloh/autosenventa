# Direcciones visuales para DRVN

- **Fecha:** 2026-11-30
- **Estado:** **reemplazada por «Cromo»** (2026-11-30). La especificación vigente es [02-direccion-cromo.md](02-direccion-cromo.md). Este documento queda como historial
- **Base:** [00-auditoria.md](00-auditoria.md)

## Qué comparten las tres

- **La foto va limpia.** El título, el precio y los datos quedan fuera de la imagen. Solo se permiten controles pequeños con fondo propio, como el contador.
- **El color de acción se reserva para acciones.** No se usa como decoración. Los estados combinan texto, icono y color.
- **Los defectos se muestran sin alarmismo.** Son información útil, no un error del sistema.
- **Se indica el origen de cada dato.** «Declarado por el propietario» no significa «Revisado por DRVN».
- **Tamaños mínimos:** 16 px para lectura y campos en móvil, 13 px para datos secundarios y controles de 44 × 44 px.
- **Logo:** se conserva. El PNG actual es claro y necesita fondo oscuro. Para usarlo sobre fondo claro se necesita una versión oscura aprobada; no se debe invertir con CSS.
- **Fuentes:** todas las propuestas están en Google Fonts. Antes de usarlas se confirmarán la licencia, los acentos y los pesos. Después se guardarán en el repo como WOFF2 y se cargarán con `next/font/local`.
- **Contraste:** las relaciones indicadas se calcularon para esos pares exactos. Los demás se revisarán al crear los componentes.

Los autos de los ejemplos son ficticios.

---

## A. Archivo vivo (recomendada)

### Concepto

Cada auto tiene un expediente editorial: primero las fotos, luego su historia y, al final, los datos que la respaldan. Toma como referencia el **reportaje fotográfico y la carpeta de servicio** que un buen dueño conserva. Los defectos ocupan un lugar propio, con sus fotos, y dan credibilidad al anuncio.

### Paleta

Neutros fríos, parecidos a una pared de estudio fotográfico, para no teñir la pintura de los autos.

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `fondo` | `#F3F5F4` | Página | — |
| `superficie` | `#FFFFFF` | Formularios y paneles | — |
| `tinta` | `#15191C` | Texto, encabezado y galería a pantalla completa | 16.15:1 sobre `fondo` |
| `grafito` | `#56616A` | Texto secundario | 5.79:1 sobre `fondo` |
| `senal` | `#B93815` | Acciones; parte del naranja de DRVN, más oscuro | 5.77:1 con blanco |
| `bitacora` | `#2F6148` | Historia y servicios; nunca «verificado» por sí solo | 6.56:1 sobre `fondo` |
| `detalle` | `#855000` | Defectos declarados | 6.10:1 sobre `fondo` |

El encabezado y la galería a pantalla completa usan `tinta`, lo que permite conservar el logo actual. El contenido y las herramientas son claros.

### Tipografía

- **Títulos: Archivo**, con ancho semiexpandido y peso 650–700. Recuerda las placas y los títulos de revistas de autos, sin imitar una marca. Se usará el archivo variable con eje de ancho.
- **Texto e interfaz: Source Sans 3**, 400–650. Funciona bien en historias largas, formularios y datos. Los números de precios y kilometrajes tendrán el mismo ancho (`tabular-nums`).
- **Escala móvil:** 13, 16, 18, 22, 28 y 34 px. En escritorio, el título llega a 52 px. La lectura se limita a unos 65 caracteres por línea.

### Fotos

- Tarjetas en 4:3. En el detalle, la portada se muestra en 4:3 en móvil y 3:2 en escritorio.
- Sin degradados, filtros ni marcos. Las esquinas son rectas en las fotos y de 6 px en los controles.
- La portada ocupa todo el ancho en móvil. En escritorio va acompañada de un mosaico que no la repite.
- La galería a pantalla completa muestra cada foto sin recortarla. Los grupos como exterior, interior, motor y detalles necesitarían BR-12; no se inventan con los datos actuales.
- Las fotos de defectos van **junto a su descripción** y también se abren en la galería.

### Densidad

Media y variable: amplia en fotos e historia, compacta en especificaciones. Una columna en móvil, dos en tableta y tres en escritorio. Cuenta y staff usan los mismos tokens con menos espacio. Los formularios conservan los controles de 44 px.

### Tono

Como un amigo que sabe de autos y habla claro. Entusiasmo con datos, sin exagerar.

- Portada: «Autos con historia. Contada por quienes los manejan.»
- Defectos: «Lo que debes saber»
- Sin resultados: «No encontramos autos con esos filtros. Prueba con menos opciones.»
- Fotos del vendedor: «Muéstralo completo, también los detalles.»
- Se evitan frases como «joya única», «impecable» u «oportunidad irrepetible», salvo que sean parte del texto del vendedor.

### Tarjeta de auto

> Foto 4:3 sin nada encima y de borde a borde de la tarjeta, que no tiene caja ni sombra.
>
> **Mazda MX-5 1994**
> Edición limitada
> **$385,000**
> 84,000 km · Guadalajara, Jal.

El título admite dos líneas, sin cortar el modelo. La versión solo aparece si existe. El precio es el dato más visible después del nombre. «Destacado» va en texto junto a los datos, no sobre el auto. Toda la tarjeta es un solo enlace. Al pasar el cursor, el título se subraya; la foto no se mueve. Más adelante podría indicar «2 defectos declarados», pero requeriría datos adicionales (BR-08). La ausencia de ese texto nunca significaría que el auto no tiene defectos.

### Encabezado del detalle

**Móvil**

> Portada de ancho completo, con «1 de 9» y «Ver fotos» en una esquina.
>
> **Mazda MX-5 1994**
> Edición limitada
> **$385,000**
> 84,000 km · Manual · Guadalajara, Jal.
>
> Publicado por **@usuario** · Ver perfil
>
> **Antes de ir a verlo**
> Defectos: 1 declarado → · Servicios: historial parcial, según el propietario → · Documento: refactura, declarada por el propietario →

Al pasar el bloque del precio aparece una barra inferior con **$385,000** y la acción principal. Mientras no exista BR-01, la acción dirá «Ver perfil»; después será «Contactar». La barra respeta el área segura, no tapa contenido ni el teclado y no aparece sobre la galería. Si falta un dato, dice «Sin información», que no es lo mismo que «Sin defectos».

**Escritorio:** portada y mosaico ocupan dos tercios. La columna derecha incluye nombre, precio, vendedor y «Antes de ir a verlo», y permanece visible mientras haya espacio. Abajo, la historia usa una columna de lectura. Después vienen «Lo que debes saber», servicios y documentación.

### Elemento distintivo

**La bitácora del auto:** una línea de tiempo con fechas y kilometrajes **reales** de propiedad y servicios. Solo aparece con al menos dos eventos fechados. Muestra los periodos sin información y no interpola kilometrajes.

### Riesgos

- Es el mayor cambio respecto al tema oscuro. Requiere comparar capturas y hacer una transición cuidadosa, para que no convivan mucho tiempo dos estilos.
- Las fotos de baja calidad se notarán más. Hará falta una buena guía para vendedores.

---

## B. Ruta nocturna

### Concepto

Parte de la identidad oscura actual, inspirada en un recorrido nocturno por la ciudad. Las fotos se ven como escenas, con contraste y movimiento. Es intensa y se siente cercana a la comunidad automotriz.

### Paleta

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `asfalto` | `#101413` | Página | — |
| `carril` | `#1B211F` | Paneles | — |
| `luz` | `#ECEEEA` | Texto | 15.89:1 sobre `asfalto` |
| `niebla` | `#A5ADA8` | Texto secundario | 8.08:1 sobre `asfalto` |
| `intermitente` | `#FF6A35` | Acciones con texto `asfalto` | 6.51:1 |
| `salvia` | `#8FB397` | Historia y servicios | 8.01:1 sobre `asfalto` |

### Tipografía

- **Títulos: Saira Semi Condensed**, 600–700: compacta, ideal para nombres largos.
- **Texto: IBM Plex Sans**, 400–600: clara en datos e instrucciones.

### Fotos

Portadas de gran formato: 4:5 en móvil y 16:9 en escritorio. El 4:5 puede recortar mucho las fotos horizontales, así que requeriría elegir el encuadre (BR-12). El texto va en una franja debajo. Las transiciones son breves y se desactivan con `prefers-reduced-motion`.

### Densidad

Baja en la portada y media en el catálogo. Cuenta y staff también serían oscuros, con superficies más claras para separar los campos.

### Tono

Directo y con ritmo: «¿Qué quieres manejar?», «Conoce su historia», «Detalles a la vista». Sin jerga de carreras ni frases que inviten a manejar rápido.

### Tarjeta de auto

> Foto 3:2. Debajo, en una franja `carril`:
>
> **MAZDA MX-5** · 1994
> **$385,000**
> 84,000 km · Guadalajara, Jal.

Las mayúsculas se aplican con CSS, para que los lectores de pantalla reciban el nombre normal. El precio usa `luz`, porque el naranja se reserva para acciones. El foco usa un contorno `luz` de 3 px.

### Encabezado del detalle

Portada de borde a borde y, debajo, una franja con «MAZDA MX-5» en grande, 1994, versión y precio. Los datos van en una fila que pasa a varias líneas en móvil. La barra fija usa `carril` y un botón naranja con texto oscuro. La historia, los defectos y los documentos quedan debajo, en bloques separados por tono.

### Ventajas y riesgos

- **A favor:** funciona con el logo actual, conserva la identidad y las fotos iluminadas destacan.
- **En contra:** el negro con naranja es común en sitios de autos. La lectura larga, los formularios y los documentos pueden cansar más, y los autos oscuros se pierden en el fondo. Tiene más presencia visual, pero comunica menos apertura.

---

## C. Cuaderno de ruta

### Concepto

Combina una guía de carretera con las notas del dueño. Une autos, personas y lugares. Es la dirección que más se acerca a Comunidad y Spots. Su estructura parte de rutas, distancias y paradas, sin decoración de mapas antiguos.

### Paleta

| Token | Valor | Uso | Contraste |
|---|---|---|---|
| `neblina` | `#E9EDF0` | Página | — |
| `hoja` | `#FFFFFF` | Contenido | — |
| `noche` | `#18202B` | Texto y encabezado | 13.93:1 sobre `neblina` |
| `pizarra` | `#505C69` | Texto secundario | 5.80:1 sobre `neblina` |
| `carretera` | `#1F4F8F` | Acciones y enlaces | 8.16:1 con blanco; 6.93:1 sobre `neblina` |
| `aviso` | `#A52A2A` | Errores del sistema, no defectos del auto | 6.02:1 sobre `neblina` |

### Tipografía

- **Títulos: Bricolage Grotesque**, 600–700: expresiva y cercana.
- **Texto: Atkinson Hyperlegible**, 400 y 700: diseñada para distinguir mejor los caracteres. Como solo se usarían dos pesos, la jerarquía dependería del tamaño y el espacio.

### Fotos

Las fotos de 3:2 se combinan con detalles en 1:1. En el detalle, la historia se alterna con fotos. Elegir qué foto acompaña cada texto requiere BR-12; mientras tanto, las fotos se quedan en la galería. Los pies de foto solo aparecen si el vendedor los escribió.

### Densidad

Media-alta en las listas y amplia en los relatos. En escritorio, las listas pueden mostrar foto y datos lado a lado. En móvil vuelven a una columna.

### Tono

Cercano, curioso y de primera mano: «¿Quién lo maneja?», «Su historia hasta hoy», «Lo que falta por atender». Los textos de Spots son prácticos: «Cómo llegar», «Antes de ir» y «Reglas del lugar».

### Tarjeta de auto

> Foto 3:2
>
> **Mazda MX-5 1994**
> 84,000 km · Guadalajara, Jal.
> **$385,000**

La tarjeta no tiene sombra. La ubicación pesa más que en las otras direcciones, pero nunca muestra una dirección particular. Las tarjetas de Spots comparten foto y título, y cambian el precio por la categoría. Una etiqueta de texto las distingue en listas mixtas.

### Encabezado del detalle

Portada en 3:2, nombre y precio en dos bloques, y una fila con kilometraje, ciudad y tiempo con el propietario. El perfil del vendedor precede la historia. En móvil, la barra fija usa un botón azul.

### Ventajas y riesgos

- **A favor:** une autos y Spots con naturalidad y da peso a las personas.
- **En contra:** el azul se aleja del naranja de DRVN. Puede parecer una guía de viajes y restar importancia a la compra. Depende más de contenido y fotos que todavía no existen.

---

## Comparación

Escala de 1 a 5, basada en criterio de diseño. **No proviene de pruebas con usuarios.**

| Criterio | A. Archivo vivo | B. Ruta nocturna | C. Cuaderno de ruta |
|---|:---:|:---:|:---:|
| Protagonismo de la foto | 5 | 5 | 4 |
| Confianza y lectura de defectos | 5 | 3 | 4 |
| Lectura en móvil y con luz de día | 5 | 3 | 5 |
| Conexión con la marca actual | 4 | 5 | 2 |
| Cuenta, documentos y staff | 5 | 3 | 4 |
| Extensión a Spots | 4 | 4 | 5 |
| Facilidad con los datos actuales | 4 | 4 | 3 |

## Recomendación: A. Archivo vivo

1. **Responde a la pregunta del comprador:** «¿Puedo confiar lo suficiente para ir a verlo?». Las fotos atraen; la historia, los defectos y el origen de los datos ayudan a decidir.
2. **Sirve para todo el producto.** La misma base funciona en anuncios, formularios, documentos y revisión.
3. **Evita dos estéticas comunes:** el marketplace lleno de cajas y el sitio de autos negro con naranja.
4. **Conserva la marca.** Mantiene el logo sobre fondo oscuro y un naranja ajustado para cumplir contraste.
5. **Funciona con los datos actuales.** La bitácora usa fechas que ya existen y desaparece si faltan datos.

De B tomaría la **galería a pantalla completa oscura**, ya incluida en A. De C tomaría **las notas prácticas de los Spots**. No mezclaría las paletas ni las tipografías.

### Cómo validarla

Antes de aplicarla a todo el sitio, la Fase 1 mostraría en `/dev/ui` una tarjeta y un encabezado del detalle con tres casos: fotos horizontales, fotos verticales o con poca luz y un anuncio con datos incompletos. Las fotos deben tener permiso de uso. También conviene probarlos con 5 personas: ¿encuentran los defectos?, ¿entienden qué declaró el propietario?, ¿saben cómo contactarlo? Esta última pregunta solo se podrá probar cuando se defina el canal de contacto.

## Decisiones iniciales (2026-11-30)

> «Cromo» reemplaza los puntos 1 y 3. Los puntos 2 y 4 siguen vigentes.

1. Se aprobó la dirección A, con contenido claro, encabezado y galería en `tinta`, y `#B93815` para acciones.
2. La marca se escribe «DRVN» en los textos y «drvn.mx» en el logo y el dominio. «driven-mx» se elimina en la Fase 1.5, junto con la actualización de las E2E.
3. El PNG actual se usa sobre `tinta`. No se ha entregado un SVG ni una versión oscura.
4. La Fase 1 agrega el sistema y `/dev/ui`. Las páginas actuales adoptan las fuentes nuevas, pero conservan sus colores y estructura hasta migrarse.
