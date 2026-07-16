"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

/** Landing spot after an OAuth redirect: the API already set the refresh cookie, so we just refresh and go. */
export default function AuthCallbackPage() {
  const router = useRouter();
  const { refresh } = useAuth();

  useEffect(() => {
    refresh().then((token) => router.replace(token ? "/dashboard" : "/login?error=oauth"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Loader2 className="animate-spin text-brand-500" size={28} />
    </div>
  );
}
