"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Logo } from "@/components/logo";
import { useAuth } from "@/lib/auth-context";
import { API_URL, apiFetch, ApiError } from "@/lib/api";
import { OAuthButtons } from "@/components/oauth-buttons";

export default function SignupPage() {
  const router = useRouter();
  const { signup } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [providers, setProviders] = useState({ google: false, github: false });

  useEffect(() => {
    apiFetch<{ google: boolean; github: boolean }>("/api/auth/providers").then(setProviders).catch(() => undefined);
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signup(email, password, name);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-grid-fade px-4">
      <div className="w-full max-w-sm animate-slide-up">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="card p-6">
          <h1 className="mb-1 font-display text-xl font-bold text-slate-900 dark:text-white">Create your account</h1>
          <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">20 free credits to start designing.</p>

          <OAuthButtons providers={providers} apiUrl={API_URL} />

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="label-base">Name</label>
              <input type="text" required className="input-base" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div>
              <label className="label-base">Email</label>
              <input type="email" required className="input-base" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="label-base">Password</label>
              <input
                type="password"
                required
                minLength={8}
                className="input-base"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && <p className="text-sm text-rose-500">{error}</p>}
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              <UserPlus size={15} /> {submitting ? "Creating account…" : "Create account"}
            </button>
          </form>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-500 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
