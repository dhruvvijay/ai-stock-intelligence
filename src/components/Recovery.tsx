"use client";
import { useEffect, useState } from "react";
import { fetchJSON } from "@/lib/api";
import { download } from "@/lib/download";
export default function Recovery({ settings = false, verified = false }) {
  const [mail, enable] = useState(false),
    [msg, tell] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    fetchJSON<{ mail: boolean }>("/api/identity")
      .then((x) => enable(x.mail))
      .catch(() => enable(false));
  }, []);
  async function run(action: string, data: object = {}) {
    lock(true);
    tell("");
    try {
      const result = await fetchJSON<{ code?: string }>("/api/identity", {
        method: "POST",
        body: JSON.stringify({ action, ...data }),
      });
      if (action === "export")
        download("stockai.json", JSON.stringify(result, null, 2));
      if (action === "delete") location.replace("/login");
      if (action === "verify" && "code" in data && data.code) location.reload();
      tell(
        action === "backup"
          ? "Store this one-time code offline. Valid for one year, until replaced or until your password changes. " +
              result.code
          : action === "reset"
            ? "Password changed. Sign in above."
            : action === "verify"
              ? "Check your inbox."
              : action === "request"
                ? "If verified, your email will receive a code."
                : "Export ready.",
      );
    } catch (e) {
      tell((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <details
      className={
        settings ? "card-static p-5 text-sm" : "text-sm mt-5 text-slate-300"
      }
    >
      <summary className="cursor-pointer">
        {settings ? "Recovery, export & deletion" : "Forgot password?"}
      </summary>
      {settings ? (
        <div className="space-y-4 pt-4">
          <button
            disabled={busy}
            className="text-accent"
            onClick={() => run("export")}
          >
            Download my account data (JSON)
          </button>
          {mail && !verified && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  "verify",
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <button
                disabled={busy}
                type="button"
                onClick={() => run("verify")}
              >
                Send verification email
              </button>
              <input
                name="code"
                className="account-field"
                placeholder="Verification code"
                required
              />
              <button disabled={busy}>Verify email</button>
            </form>
          )}
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const password = new FormData(form).get("password");
              form.reset();
              run("backup", { password });
            }}
          >
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              className="account-field"
              placeholder="Current password"
              required
              minLength={10}
            />
            <button className="account-primary" disabled={busy}>
              Generate new recovery code
            </button>
            <button
              type="button"
              className="block text-red-400"
              disabled={busy}
              onClick={(e) => {
                const form = e.currentTarget.form!;
                if (!form.reportValidity()) return;
                const code = prompt(
                  "Permanently delete your account and all its records? Type DELETE to confirm.",
                );
                if (code === "DELETE")
                  run("delete", {
                    password: new FormData(form).get("password"),
                    code,
                  });
              }}
            >
              Delete my account
            </button>
          </form>
        </div>
      ) : (
        <form
          className="pt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            run("reset", Object.fromEntries(new FormData(form)));
            form.reset();
          }}
        >
          <p>
            {mail
              ? "Use your saved code or request one at your verified address."
              : "Use the one-time code generated in Account settings. Email reset is unavailable."}
          </p>
          <input
            type="email"
            name="email"
            required
            placeholder="Account email"
            className="account-field"
          />
          {mail && (
            <button
              type="button"
              disabled={busy}
              onClick={(e) =>
                run("request", {
                  email: new FormData(e.currentTarget.form!).get("email"),
                })
              }
            >
              Email me a code
            </button>
          )}
          <input
            name="code"
            required
            placeholder="Recovery code"
            className="account-field"
          />
          <input
            type="password"
            name="password"
            required
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            placeholder="New password · 10+ characters"
            className="account-field"
          />
          <button className="account-primary" disabled={busy}>
            Reset password
          </button>
        </form>
      )}
      <p role="status" className="break-all mt-3">
        {msg}
      </p>
    </details>
  );
}
