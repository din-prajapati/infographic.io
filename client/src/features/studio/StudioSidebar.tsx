import { useState } from 'react';
import { Link } from 'wouter';
import { MessageSquare, PanelLeft, Plus, Search, X } from 'lucide-react';
import { WORKSPACE_NAV } from '../workspace/navigation';
import { groupChats, type ChatItem } from './chats';

interface Props {
  open: boolean; onToggle: () => void;
  chats: ChatItem[]; loading: boolean; failed: boolean; onRetry: () => void;
  activeId: string | undefined;
  onCreate: () => void; onNewChat: () => void; onOpenChat: () => void;
}
const RAIL = WORKSPACE_NAV.filter(item => ['studio', 'home', 'listings', 'templates', 'designs', 'agent-brand'].includes(item.id));

/** US-EDIT-089 — the narrow menu and the chat panel beside it. */
export function StudioSidebar({ open, onToggle, chats, loading, failed, onRetry, activeId, onCreate, onNewChat, onOpenChat }: Props) {
  const [query, setQuery] = useState('');
  const groups = groupChats(chats, query);
  return (
    <>
      <nav className="studio-rail" aria-label="Main menu">
        <button type="button" className="studio-rail-toggle" aria-label={open ? 'Collapse chats' : 'Expand chats'} aria-expanded={open} aria-controls="studio-chats" onClick={onToggle}><PanelLeft aria-hidden="true" /></button>
        <button type="button" className="studio-create" aria-haspopup="dialog" onClick={onCreate}><span><Plus aria-hidden="true" /></span>Create</button>
        {RAIL.map(({ id, href, label, icon: Icon }) => <Link key={id} href={href} className="studio-rail-item" {...(id === 'studio' ? { 'aria-current': 'page' as const, onClick: onNewChat } : {})}><Icon aria-hidden="true" />{label}</Link>)}
      </nav>
      <aside id="studio-chats" className="studio-chats" aria-label="Chats" hidden={!open}>
        <h2>Buildographic Studio</h2>
        <div className="studio-search">
          <Search aria-hidden="true" />
          <input type="text" aria-label="Search chats" placeholder="Search chats" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Escape' && query) { event.stopPropagation(); setQuery(''); } }} />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X aria-hidden="true" /></button>}
        </div>
        <button type="button" className="ws-btn studio-new" onClick={onNewChat}><Plus aria-hidden="true" />New chat</button>
        <div className="studio-chat-list">
          {groups.map(group => (
            <section key={group.title} aria-label={group.title}>
              <h3>{group.title}</h3>
              {group.items.map(chat => <Link key={chat.id} href={`/studio/c/${chat.id}`} className="studio-chat-row" title={chat.title} aria-current={chat.id === activeId ? 'page' : undefined} onClick={onOpenChat}><MessageSquare aria-hidden="true" /><span>{chat.title}</span></Link>)}
            </section>
          ))}
          {loading && <p role="status">Loading your chats…</p>}
          {failed && <p role="alert">Your chats couldn’t be loaded. <button type="button" className="studio-link" onClick={onRetry}>Try again</button></p>}
          {!loading && !failed && !groups.length && <p role="status">{query.trim() ? 'No chats match your search.' : 'Your chats will appear here.'}</p>}
        </div>
      </aside>
    </>
  );
}
