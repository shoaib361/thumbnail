const STYLES: Record<string, string> = {
  queued: "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300",
  running: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  done: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  error: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
};

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${STYLES[status] ?? STYLES.queued} capitalize`}>{status}</span>;
}
