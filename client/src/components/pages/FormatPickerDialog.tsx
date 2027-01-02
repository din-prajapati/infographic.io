/**
 * FormatPickerDialog — the "Create a design" popup (US-EDIT-092).
 *
 * Kinds of design on the left, a search across every kind, the sizes used last and the popular ones. Choosing a tile
 * creates the canvas at once; there is no second step. Studio, Templates, Designs and a listing all open this popup.
 *
 * Template selection deliberately does NOT live here: templates are chosen in Studio or in the editor's left rail.
 * Tile artwork comes from `formatPreviews.tsx`. No pixel dimensions are shown except for Custom size (US-AI-038 AC8).
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Ellipsis, Facebook, Instagram, Mail, Maximize2, MessageCircle, Printer, Search, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { CUSTOM_FORMAT_ID, CUSTOM_SIZE, FORMAT_TAXONOMY, formatDisplayName, getFormatById, searchFormats, type PlatformFormat } from "../../lib/formatTaxonomy";
import { FormatPreview } from "../../lib/formatPreviews";
import { getRecentFormats, rememberFormat } from "../../lib/storage";

export interface FormatPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `templateId` stays for callers with another entry point; this popup never supplies one. `formatId` names a listed format. */
  onSelect: (width: number, height: number, templateId?: string, formatId?: string) => void;
}

const FOR_YOU = FORMAT_TAXONOMY[0].platform;
const KINDS: Record<string, { color: string; icon: ReactNode }> = {
  "For you": { color: "#076b6c", icon: <Sparkles /> },
  Instagram: { color: "#c13584", icon: <Instagram /> },
  Facebook: { color: "#1d5fbf", icon: <Facebook /> },
  WhatsApp: { color: "#15803d", icon: <MessageCircle /> },
  Printables: { color: "#6b21a8", icon: <Printer /> },
  Email: { color: "#b45309", icon: <Mail /> },
  Other: { color: "#475569", icon: <Ellipsis /> },
  [CUSTOM_FORMAT_ID]: { color: "#202a35", icon: <Maximize2 /> },
};

export function FormatPickerDialog({ open, onOpenChange, onSelect }: FormatPickerDialogProps) {
  const [kind, setKind] = useState<string>(FOR_YOU);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<PlatformFormat[]>([]);
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [error, setError] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setKind(FOR_YOU); setQuery(""); setWidth(""); setHeight(""); setError("");
    setRecent(getRecentFormats().map(getFormatById).filter((format): format is PlatformFormat => !!format));
  }, [open]);

  const searching = !!query.trim();
  const found = searching ? searchFormats(query) : [];
  const custom = !searching && kind === CUSTOM_FORMAT_ID;
  const group = FORMAT_TAXONOMY.find(item => item.platform === kind);
  const shelves = searching ? (found.length ? [{ title: "Results", formats: found }] : [])
    : kind === FOR_YOU ? [...(recent.length ? [{ title: "Recently used", formats: recent }] : []), { title: "Popular with agents", formats: group!.formats }]
    : group ? [{ title: group.platform, formats: group.formats }] : [];

  const choose = (format: PlatformFormat) => { rememberFormat(format.id); onSelect(format.width, format.height, undefined, format.id); };
  const createCustom = () => {
    const size = [width, height].map(value => /^\d{1,6}$/.test(value.trim()) ? Number(value) : 0);
    if (size.some(value => value < CUSTOM_SIZE.min || value > CUSTOM_SIZE.max)) { setError("Enter a width and height from 100 to 10,000."); return; }
    setError("");
    onSelect(size[0], size[1]);
  };

  const kindButton = (id: string, label: string) => (
    <button key={id} type="button" aria-pressed={!searching && kind === id} onClick={() => { setKind(id); setQuery(""); setError(""); }}>
      <span aria-hidden="true" style={{ "--kind": KINDS[id]?.color } as CSSProperties}>{KINDS[id]?.icon ?? <Ellipsis />}</span>{label}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          event.preventDefault();
          search.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus(); }
        }}
        className="format-picker"
      >
        <div className="format-picker-body">
          <nav className="format-picker-categories" aria-label="Kinds of design">
            <DialogTitle>Create a design</DialogTitle>
            {FORMAT_TAXONOMY.map(item => kindButton(item.platform, item.platform))}
            {kindButton(CUSTOM_FORMAT_ID, "Custom size")}
          </nav>
          <div className="format-picker-side">
            <div className="format-picker-search">
              <Search aria-hidden="true" />
              <input ref={search} type="text" aria-label="Search formats" placeholder="What would you like to create?" value={query} onChange={event => setQuery(event.target.value)} />
            </div>
            <div className="format-picker-options">
              {shelves.map(shelf => (
                <section key={shelf.title} aria-label={shelf.title}>
                  <h3>{shelf.title}</h3>
                  <div className="format-picker-tiles">
                    {shelf.formats.map(format => (
                      <button key={format.id} type="button" className="format-picker-tile" onClick={() => choose(format)}>
                        <span className="format-picker-art"><FormatPreview formatId={format.id} /></span>
                        <span>{formatDisplayName(format.id)}{searching && format.id.startsWith("print-") && <small> Print</small>}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ))}
              {searching && !found.length && <p role="status">No format matches your search. Try “story” or “flyer”, or choose Custom size.</p>}
              {custom && (
                <form className="format-picker-custom" aria-label="Custom size" noValidate onSubmit={event => { event.preventDefault(); createCustom(); }}>
                  <h3>Custom size</h3>
                  <p>Any size from 100 to 10,000 pixels.</p>
                  <div>
                    <label>Width (px)<input inputMode="numeric" placeholder="1200" value={width} aria-invalid={!!error} onChange={event => { setWidth(event.target.value); setError(""); }} /></label>
                    <label>Height (px)<input inputMode="numeric" placeholder="800" value={height} aria-invalid={!!error} onChange={event => { setHeight(event.target.value); setError(""); }} /></label>
                    <button type="submit">Create design</button>
                  </div>
                  {error && <p role="alert">{error}</p>}
                </form>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
