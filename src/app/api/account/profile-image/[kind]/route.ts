import { NextResponse, type NextRequest } from "next/server";
import { changeProfileImage, isProfileImageKind } from "@/lib/profile-image-service";
import { PROFILE_IMAGE_MAX_BYTES, type ProfileActionResult } from "@/lib/public-profile-contract";

function result(body: ProfileActionResult) {
  const status = body.ok ? 200 : ({
    INVALID: 400, AUTH_REQUIRED: 401, FORBIDDEN: 403, NOT_FOUND: 404, CONFLICT: 409,
    TOO_LARGE: 413, IMAGE_TOO_SMALL: 422, RATE_LIMITED: 429, UNKNOWN: 500,
  })[body.error];
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ kind: string }> }) {
  if (request.headers.get("origin") !== request.nextUrl.origin) return result({ ok: false, error: "FORBIDDEN" });
  const { kind } = await context.params;
  if (!isProfileImageKind(kind)) return result({ ok: false, error: "INVALID" });
  const reader = request.body?.getReader();
  if (!reader) return result({ ok: false, error: "INVALID" });
  const parts: ArrayBuffer[] = [];
  let bytes = 0;
  while (true) {
    const read = await reader.read();
    if (read.done) break;
    bytes += read.value.byteLength;
    if (bytes > PROFILE_IMAGE_MAX_BYTES) {
      await reader.cancel();
      return result({ ok: false, error: "TOO_LARGE" });
    }
    parts.push(Uint8Array.from(read.value).buffer);
  }
  return result(await changeProfileImage(kind, new Blob(parts)));
}
