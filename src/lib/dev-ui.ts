type Env = Partial<Record<"NODE_ENV" | "VERCEL_ENV" | "DRVN_ENABLE_DEV_UI", string>>;

/**
 * /dev/ui solo existe en desarrollo local o en vistas previas que lo pidan
 * explícitamente con DRVN_ENABLE_DEV_UI=true. En Production de Vercel nunca.
 */
export function isDevUiEnabled(env: Env = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  if (env.NODE_ENV === "development") return true;
  return env.DRVN_ENABLE_DEV_UI === "true";
}
