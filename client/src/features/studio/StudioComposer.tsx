import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'wouter';
import { ArrowUp, Building2, FolderOpen, Images, LayoutTemplate, Mic, Plus, Upload, X } from 'lucide-react';
import type { MarketId } from '@shared/locale';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useTheme } from '@/lib/theme-provider';
import type { SavedPropertySummary } from '../listings/listingsApi';
import type { StudioTemplate } from './kinds';
import { TemplatePicture } from './StudioWall';

interface SpeechResult { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Speech { lang: string; interimResults: boolean; onresult: ((event: SpeechResult) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start(): void; abort(): void }
/** The browser's own speech recognition, where it has one. The button is hidden otherwise. */
const speechApi = (): (new () => Speech) | undefined => {
  const host = window as unknown as Record<string, new () => Speech>;
  return host.SpeechRecognition ?? host.webkitSpeechRecognition;
};

interface Props {
  inputRef: RefObject<HTMLTextAreaElement>;
  value: string; onChange: (value: string) => void; placeholder: string;
  listing: Pick<SavedPropertySummary, 'id' | 'name' | 'coverUrl'> | null; noListings: boolean; listingsFailed: boolean;
  template: StudioTemplate | null; market: MarketId | null; photo: string | null;
  /** In a chat the listing and template are already in the thread, so the box shows them only when they change. */
  attached: boolean;
  busy: boolean; canSend: boolean; notice: string | null;
  onSend: () => void; onStop: () => void; onRemoveTemplate: () => void; onRemovePhoto: () => void;
  onChooseTemplate: () => void; onChooseListing: () => void; onChoosePhoto: () => void; onChooseDesign: () => void; onUpload: (file: File) => void;
}

export function StudioComposer(props: Props) {
  const { inputRef, value, onChange, listing, template, photo, busy, canSend, notice } = props;
  const { resolvedTheme } = useTheme();
  const file = useRef<HTMLInputElement>(null);
  const speech = useRef<Speech | null>(null);
  const [listening, setListening] = useState(false);
  const [speechFailed, setSpeechFailed] = useState(false);
  const Speech = speechApi();
  useEffect(() => () => speech.current?.abort(), []);
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.min(134, Math.max(50, input.scrollHeight))}px`;
  }, [value, inputRef]);

  const speak = () => {
    if (listening) { speech.current?.abort(); setListening(false); return; }
    if (!Speech) return;
    const heard = new Speech();
    const before = value.trim();
    heard.lang = navigator.language;
    heard.interimResults = true;
    heard.onresult = event => onChange([before, Array.from(event.results, result => result[0].transcript).join(' ').trim()].filter(Boolean).join(' '));
    heard.onend = () => { setListening(false); inputRef.current?.focus(); };
    heard.onerror = () => { setListening(false); setSpeechFailed(true); };
    speech.current = heard;
    setSpeechFailed(false); setListening(true);
    heard.start();
  };

  return (
    <form className="studio-composer" aria-label="Your request" onSubmit={event => { event.preventDefault(); if (canSend) props.onSend(); }}>
      {props.attached && <div className="studio-attached">
        {template && <span className="studio-thumb" title={template.name}><TemplatePicture template={template} market={props.market} width={160} /><button type="button" aria-label="Remove the template" onClick={props.onRemoveTemplate}><X aria-hidden="true" /></button></span>}
        {listing && <button type="button" className="studio-chip" aria-label={`Your listing: ${listing.name}. Choose another`} onClick={props.onChooseListing}>
          {listing.coverUrl ? <img src={listing.coverUrl} alt="" /> : <span className="studio-chip-blank"><Building2 aria-hidden="true" /></span>}
          <span><strong>{listing.name || 'Untitled listing'}</strong><small>Your listing</small></span>
        </button>}
        {!listing && props.noListings && <p className="studio-attach-note">Studio designs start from a saved listing. <Link href="/listings/new" className="studio-link">Add your first listing</Link></p>}
        {!listing && props.listingsFailed && <p className="studio-attach-note" role="alert">Your listings couldn’t be loaded. Reload the page to try again.</p>}
        {photo && <span className="studio-thumb studio-thumb-photo"><img src={photo} alt="The photo you chose" /><button type="button" aria-label="Remove the photo" onClick={props.onRemovePhoto}><X aria-hidden="true" /></button></span>}
      </div>}
      <textarea ref={inputRef} rows={2} aria-label="Message the assistant" placeholder={listening ? 'Listening…' : props.placeholder} value={value} maxLength={1000}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (canSend) props.onSend(); } }} />
      {(notice || speechFailed) && <p className="studio-notice" role="alert">{notice ?? 'I couldn’t hear that. Check that the microphone is allowed, or type your request.'}</p>}
      <div className="studio-tools">
        <DropdownMenu>
          <DropdownMenuTrigger asChild><button type="button" className="studio-tool studio-add" aria-label="Add to your request"><Plus aria-hidden="true" /></button></DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="v3-theme ws-tokens studio-menu" data-theme={resolvedTheme}>
            <DropdownMenuItem onSelect={props.onChooseTemplate}><LayoutTemplate aria-hidden="true" />Choose a template</DropdownMenuItem>
            <DropdownMenuItem onSelect={props.onChooseListing}><Building2 aria-hidden="true" />Choose another listing</DropdownMenuItem>
            <DropdownMenuItem disabled={!listing} onSelect={props.onChoosePhoto}><Images aria-hidden="true" />Listing photos</DropdownMenuItem>
            <DropdownMenuItem onSelect={props.onChooseDesign}><FolderOpen aria-hidden="true" />Past designs</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => file.current?.click()}><Upload aria-hidden="true" />Upload a photo</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input ref={file} type="file" hidden aria-label="Upload a photo" accept="image/png,image/jpeg,image/webp" onChange={event => { const chosen = event.target.files?.[0]; event.target.value = ''; if (chosen) props.onUpload(chosen); }} />
        <span className="studio-tools-gap" />
        {Speech && <button type="button" className="studio-tool" aria-label="Speak your request" aria-pressed={listening} onClick={speak}><Mic aria-hidden="true" /></button>}
        {busy ? <button key="stop" type="button" className="studio-send" aria-label="Stop" title="Stop" onClick={props.onStop}><span className="studio-stop" aria-hidden="true" /></button>
          : <button key="send" type="submit" className="studio-send" aria-label="Send" disabled={!canSend}><ArrowUp aria-hidden="true" /></button>}
      </div>
      {busy && <span className="sr-only">You can send the next request when this design is ready.</span>}
    </form>
  );
}
