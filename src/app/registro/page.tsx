import { RegistrationForm } from "@/components/registration-form";
import { safeInternalPath } from "@/lib/auth-policy";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : undefined;
  const next = typeof params.next === "string" ? safeInternalPath(params.next, "") || undefined : undefined;
  return <RegistrationForm error={error as Parameters<typeof RegistrationForm>[0]["error"]} next={next} />;
}
