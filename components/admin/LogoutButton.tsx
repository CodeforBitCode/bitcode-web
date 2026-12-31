"use client";

import { useSubmission } from "@/components/useSubmission";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function LogoutButton() {
  const submit = useSubmission();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "submitting" | "error">("idle");

  async function logout() {
    setState("submitting");
    await submit(async (signal) => {
      const response = await fetch("/api/admin/logout", { signal, method: "POST" });
      if (!response.ok) {
        setState("error");
        return;
      }
      router.replace("/admin/login");
      router.refresh();
    }, () => {
      setState("error");
    });
  }

  return (
    <div className="admin-logout-control">
      <button className="admin-logout" type="button" onClick={logout} disabled={state === "submitting"}>
        {state === "submitting" ? "Signing out…" : "Sign out"}
      </button>
      {state === "error" && <span role="alert">Could not sign out</span>}
    </div>
  );
}
