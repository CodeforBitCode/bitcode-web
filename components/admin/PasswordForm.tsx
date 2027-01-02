"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSubmission } from "@/components/useSubmission";

const titles = {
  forgot: "Forgot password?",
  reset: "Reset password",
  change: "Change password",
};

export function PasswordForm({ action }: { action: keyof typeof titles }) {
  const token = useRef("");
  const submit = useSubmission();
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const forgot = action === "forgot";
  const change = action === "change";

  useEffect(() => {
    if (action !== "reset" || token.current) return;
    token.current = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname);
  }, [action]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = data.get("password");
    if (!forgot && password !== data.get("confirm")) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setState("busy");
    function fail(message = "Password service unavailable. Please try again later.") {
      setError(message);
      setState("idle");
    }
    await submit(async signal => {
      const response = await fetch(`/api/admin/${action}-password`, {
        method: "POST", signal, redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(forgot ? { email: data.get("email") }
          : change ? { current: data.get("current"), password }
          : { token: token.current, password }),
      });
      if (response.status === 422) return fail("Choose a different, uncommon passphrase of at least 15 characters.");
      if (response.status === 429) return fail("Too many attempts. Try again later.");
      if (response.status === 403) return fail("Please sign in again.");
      if (response.status === 400) return fail(forgot ? "Check your email address."
        : change ? "Check your current password and confirm your staff email has been verified."
        : "This link is invalid or expired. Request a new link.");
      if (!response.ok) return fail();
      token.current = "";
      setState("done");
    }, () => fail());
  }

  return (
    <section className="admin-login-page">
      <div className="admin-login-card">
        <span className="eyebrow">{change ? "Account settings" : "BitCode internal"}</span>
        <h1>{titles[action]}</h1>
        {state === "done" ? (
          <p role="status">{forgot
            ? "If your account is eligible, you’ll receive an email with a link that expires in 15 minutes."
            : "Password updated. All sessions have been signed out. Sign in with your new password."}</p>
        ) : (
          <>
            <p>{forgot ? "Enter your staff email to request a reset link."
              : "Use 15–128 characters. Avoid common or repeated passwords. You’ll be signed out on all devices."}</p>
            <form className="admin-login-form" method="post" onSubmit={handleSubmit}>
              {forgot ? (
                <label>Email<input required type="email" name="email" autoComplete="email" maxLength={320} /></label>
              ) : (
                <>
                  {change && <PasswordInput name="current" label="Current password" />}
                  <PasswordInput name="password" label="New password" />
                  <PasswordInput name="confirm" label="Confirm new password" />
                </>
              )}
              {error && <p className="admin-form-error" role="alert">{error}</p>}
              <button className="button button--primary" disabled={state === "busy"}>
                {state === "busy" ? "Please wait…" : forgot ? "Send reset link" : titles[action]}
              </button>
            </form>
          </>
        )}
        {action === "reset" && error ? (
          <a className="password-link" href="/admin/forgot-password">Request a new link</a>
        ) : (
          <a className="password-link" href={change && state !== "done" ? "/admin" : "/admin/login"}>
            {change && state !== "done" ? "Back to dashboard" : "Back to sign in"}
          </a>
        )}
      </div>
    </section>
  );
}

function PasswordInput({ name, label }: { name: string; label: string }) {
  return (
    <label>{label}
      <input type="password" name={name} required minLength={name === "current" ? 12 : 15} maxLength={128}
        autoComplete={name === "current" ? "current-password" : "new-password"} />
    </label>
  );
}
