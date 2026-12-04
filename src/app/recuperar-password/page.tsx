import { resetPassword } from "@/app/auth-actions";
import { AuthForm } from "@/components/auth-form";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { error, sent } = await searchParams;
  const message = sent === "1"
    ? { kind: "success" as const, text: "Si la cuenta existe, enviamos un enlace de recuperación." }
    : error === "link"
    ? { kind: "error" as const, text: "El enlace no es válido o ya venció. Solicita uno nuevo." }
    : error === "invalid" ? { kind: "error" as const, text: "Revisa el correo e inténtalo de nuevo." } : undefined;
  return <AuthForm title="Recuperar contraseña" action={resetPassword} submitLabel="Enviar enlace" password={false}
    message={message} footer={{ href: "/login", label: "Volver a iniciar sesión" }} />;
}
