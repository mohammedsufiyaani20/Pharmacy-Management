export function Badge({ tone = 'slate', children }) {
  const styles = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    teal: 'bg-teal-50 text-teal-700 ring-teal-600/20',
    slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[tone] || styles.slate}`}>
      {children}
    </span>
  );
}
