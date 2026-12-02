# BR-01 · Contrato para Diseño

La UI puede importar `ContactSellerInput`, `ContactSellerResult` y `CONTACT_MESSAGE_MAX` desde `@/lib/contact-seller-contract`. La proyección pública `get_public_listing` incluye exactamente `contactAvailable: boolean`. Por defecto es `false`. La habilitación es privada y deberá activarse sólo tras validar el proveedor y la participación del vendedor. No hay envío real en esta etapa.

## Respuesta definitiva

- Éxito: `{ ok: true, status: "queued" }`. El mensaje fue aceptado para envío, todavía no garantiza entrega.
- Error: `{ ok: false, error, message }`. La clave se llama **error**. Los códigos son `unauthenticated`, `unavailable`, `rate_limited`, `invalid` y `unknown`.
- `invalid` puede añadir `fieldErrors: { message?: string[], listingId?: string[], idempotencyKey?: string[] }`. El mensaje es texto plano obligatorio después de aplicar trim. Máximo **1,500 caracteres** tanto en `maxLength` y contador de UI como en servidor.
- Mensaje vacío: «Escribe tu mensaje antes de enviarlo.» Mensaje largo: «Tu mensaje debe tener como máximo 1,500 caracteres.»
- `rate_limited` siempre incluye `retryAfterSeconds` como entero positivo. Usar ese valor para mostrar el tiempo restante. Límites aprobados: tres mensajes por comprador y anuncio en 24 horas, diez por comprador en 24 horas y un guard adicional por IP.
- Reutilizar la misma `idempotencyKey` UUID si se reintenta el mismo mensaje. Una edición del contenido es un nuevo envío.

El vendedor ve sólo el **@username** y el mensaje del comprador, con un alias de DRVN en `Reply-To`. Se mantiene el alias después de la primera respuesta. El comprador recibe la respuesta en su correo sin revelar su dirección al vendedor. Cuerpo hasta 7 días y metadatos 30 días.

## Retorno después de autenticarse

Usar un destino interno como `/autos/<id>?contacto=1#contacto`. La UI abre el formulario al encontrar ese indicador. Login ya conserva un `next` interno. **BR-02** debe conservar el mismo destino a través de registro y confirmación por correo. No poner el texto del mensaje en la URL.

## Resend temporal

| Uso | Valor que se configura fuera del código |
| --- | --- |
| Remitente | avisos@drvn.cobalto.blue |
| Alias de respuesta | mensajes.drvn.cobalto.blue |
| Return-Path | send.drvn.cobalto.blue |

Variables exclusivas de servidor: `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `CONTACT_FROM_EMAIL`, `CONTACT_REPLY_DOMAIN` y `CONTACT_RELAY_TOKEN_SECRET`. El Return-Path se configura en Resend y DNS, no lo construye la app. Publicar exactamente DKIM, SPF y MX de envío que entregue Resend, y el MX de recepción para mensajes. Respetar el DMARC existente de cobalto.blue. La activación queda pendiente de confirmar el dominio verificado.
