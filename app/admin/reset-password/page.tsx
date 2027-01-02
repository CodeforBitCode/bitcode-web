import { PasswordForm } from "@/components/admin/PasswordForm";

export const metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function PasswordPage() {
  return <PasswordForm action="reset" />;
}
