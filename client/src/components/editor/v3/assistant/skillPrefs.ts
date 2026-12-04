/** Per-browser skill preferences for the Skills panel: recently used and favourite skill ids. */
const RECENT_KEY = 'v3.skills.recent';
const FAVOURITE_KEY = 'v3.skills.favourites';
const RECENT_MAX = 6;

function read(key: string): string[] {
  try { const value = JSON.parse(localStorage.getItem(key) ?? '[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []; } catch { return []; }
}
function write(key: string, ids: string[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* storage unavailable: lasts this visit */ }
}
export const recentSkills = () => read(RECENT_KEY);
export const favouriteSkills = () => read(FAVOURITE_KEY);
export function noteSkillUsed(id: string) { write(RECENT_KEY, [id, ...read(RECENT_KEY).filter(item => item !== id)].slice(0, RECENT_MAX)); }
export function toggleFavouriteSkill(id: string): string[] {
  const current = read(FAVOURITE_KEY);
  const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
  write(FAVOURITE_KEY, next);
  return next;
}
