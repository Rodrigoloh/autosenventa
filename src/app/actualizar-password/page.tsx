import { redirect } from "next/navigation";
import { RECOVERY_PAGE } from "@/lib/password-recovery";

export default function UpdatePasswordPage() {
  redirect(RECOVERY_PAGE);
}
