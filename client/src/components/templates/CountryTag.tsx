export function CountryTag({ code, label }: { code: string; label: string }) {
  return (
    <span
      title={label}
      className="inline-flex items-center rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground"
    >
      <span aria-hidden="true">{code}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
