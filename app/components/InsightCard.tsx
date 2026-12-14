interface InsightCardProps {
  title: string;
  dot?: string;
  children: React.ReactNode;
  className?: string;
}

/** Small text card used for data-driven callouts (matches the CNS/HRA insight style). */
export default function InsightCard({ title, dot = "bg-teal-500", children, className = "" }: InsightCardProps) {
  return (
    <div className={`bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-center gap-2">
        <div className={`w-1.5 h-1.5 rounded-full ${dot}`} />
        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider">{title}</span>
      </div>
      <div className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{children}</div>
    </div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{children}</span>
      <div className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

export function NoteBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-700 dark:text-amber-300">
      {children}
    </div>
  );
}

export function B({ children }: { children: React.ReactNode }) {
  return <span className="text-zinc-800 dark:text-zinc-200 font-medium">{children}</span>;
}

export function PageHeader({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight">{title}</h1>
      <p className="text-zinc-600 dark:text-zinc-400 text-sm max-w-3xl">{children}</p>
    </div>
  );
}
