import "server-only";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";

/** Secciones solo para admin: a staff le responden 404, como si no existieran. */
export async function requireAdminSection() {
  const viewer = await requireRole(["staff", "admin"]);
  if (viewer.role !== "admin") notFound();
  return viewer;
}
