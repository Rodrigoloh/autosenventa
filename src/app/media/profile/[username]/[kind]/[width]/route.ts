import { usernameSchema } from "@/lib/auth-validation";
import { isProfileImageKind, readVisibleProfileImage } from "@/lib/profile-image-service";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(_request: Request, context: {
  params: Promise<{ username: string; kind: string; width: string }>;
}) {
  const { username, kind, width } = await context.params;
  const parsed = usernameSchema.safeParse(username);
  const size = /^(\d+)\.webp$/.exec(width);
  if (!parsed.success || !isProfileImageKind(kind) || !size) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const body = await readVisibleProfileImage(parsed.data, kind, Number(size[1]));
  return body
    ? new Response(body, { headers: { ...privateHeaders, "Content-Type": "image/webp" } })
    : new Response(null, { status: 404, headers: privateHeaders });
}
