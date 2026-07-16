"use client";

import { Github } from "lucide-react";

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.47c-.28 1.5-1.13 2.77-2.4 3.62v3h3.87c2.27-2.09 3.58-5.17 3.58-8.81z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.11C3.25 21.3 7.28 24 12 24z"
      />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.6H1.28A11.96 11.96 0 000 12c0 1.93.46 3.76 1.28 5.4z" />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.94 1.19 15.24 0 12 0 7.28 0 3.25 2.7 1.28 6.6l3.99 3.1C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

export function OAuthButtons({
  providers,
  apiUrl,
}: {
  providers: { google: boolean; github: boolean };
  apiUrl: string;
}) {
  if (!providers.google && !providers.github) return null;

  return (
    <div className="space-y-2">
      {providers.google && (
        <a href={`${apiUrl}/api/auth/google`} className="btn-secondary w-full">
          <GoogleIcon /> Continue with Google
        </a>
      )}
      {providers.github && (
        <a href={`${apiUrl}/api/auth/github`} className="btn-secondary w-full">
          <Github size={16} /> Continue with GitHub
        </a>
      )}
      <div className="relative py-2 text-center text-xs text-slate-400">
        <span className="relative bg-white px-2 dark:bg-[#0c0e14]">or</span>
        <div className="absolute inset-x-0 top-1/2 -z-10 h-px bg-slate-200 dark:bg-white/10" />
      </div>
    </div>
  );
}
