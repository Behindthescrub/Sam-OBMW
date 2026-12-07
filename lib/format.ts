export function rupees(n: number | string | null | undefined): string {
  const v = Number(n) || 0;
  return '₹' + (Math.round(v * 100) / 100).toLocaleString('en-IN');
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}
