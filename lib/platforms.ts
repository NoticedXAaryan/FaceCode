/** Turns what people type ("@maya", "instagram.com/maya", a full URL) into one stored value and one safe URL. */

type Platform = {
  id: string;
  name: string;
  placeholder: string;
  /** Handle platforms build the URL from the handle. */
  url?: (handle: string) => string;
  hosts?: string[];
  handle?: RegExp;
};

export const PLATFORMS = [
  { id: 'instagram', name: 'Instagram', placeholder: 'username', url: (h) => `https://instagram.com/${h}`, hosts: ['instagram.com'], handle: /^[\w.]{1,30}$/ },
  { id: 'linkedin', name: 'LinkedIn', placeholder: 'your-profile-name', url: (h) => `https://www.linkedin.com/in/${h}`, hosts: ['linkedin.com'], handle: /^[\p{L}\p{N}_-]{2,100}$/u },
  { id: 'whatsapp', name: 'WhatsApp', placeholder: '+91 98765 43210', url: (h) => `https://wa.me/${h}`, hosts: ['wa.me'], handle: /^\d{7,15}$/ },
  { id: 'x', name: 'X', placeholder: 'username', url: (h) => `https://x.com/${h}`, hosts: ['x.com', 'twitter.com'], handle: /^\w{1,15}$/ },
  { id: 'snapchat', name: 'Snapchat', placeholder: 'username', url: (h) => `https://www.snapchat.com/add/${h}`, hosts: ['snapchat.com'], handle: /^[\w.-]{3,30}$/ },
  { id: 'tiktok', name: 'TikTok', placeholder: 'username', url: (h) => `https://www.tiktok.com/@${h}`, hosts: ['tiktok.com'], handle: /^[\w.]{2,24}$/ },
  { id: 'youtube', name: 'YouTube', placeholder: 'channel handle', url: (h) => `https://www.youtube.com/@${h}`, hosts: ['youtube.com'], handle: /^[\w.-]{3,30}$/ },
  { id: 'github', name: 'GitHub', placeholder: 'username', url: (h) => `https://github.com/${h}`, hosts: ['github.com'], handle: /^[A-Za-z\d-]{1,39}$/ },
  { id: 'telegram', name: 'Telegram', placeholder: 'username', url: (h) => `https://t.me/${h}`, hosts: ['t.me', 'telegram.me'], handle: /^\w{4,32}$/ },
  { id: 'spotify', name: 'Spotify', placeholder: 'open.spotify.com/user/…', hosts: ['open.spotify.com', 'spotify.link'] },
  { id: 'discord', name: 'Discord', placeholder: 'discord.gg/… or username', hosts: ['discord.gg', 'discord.com'], handle: /^[\w.]{2,32}$/ },
  { id: 'phone', name: 'Phone', placeholder: '+91 98765 43210', url: (h) => `tel:+${h}`, handle: /^\d{7,15}$/ },
  { id: 'email', name: 'Email', placeholder: 'you@example.com', url: (h) => `mailto:${h}`, handle: /^[^\s@?&<>"]+@[^\s@?&<>"]+\.[^\s@?&<>"]+$/ },
  { id: 'website', name: 'Website', placeholder: 'yoursite.com' },
] as const satisfies Platform[];

export type PlatformId = (typeof PLATFORMS)[number]['id'];
const byId = new Map<string, Platform>(PLATFORMS.map((p) => [p.id, p]));

export const platformName = (id: string) => byId.get(id)?.name ?? id;
export const platformPlaceholder = (id: string) => byId.get(id)?.placeholder ?? '';

function parseUrl(input: string): URL | null {
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`);
    const web = url.protocol === 'https:' || url.protocol === 'http:';
    return web && url.hostname.includes('.') && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

const onHost = (url: URL, hosts: string[]) =>
  hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`));

/** Returns the value to store, or null when it does not make sense for this platform. */
export function normaliseLink(id: string, raw: string): string | null {
  const platform = byId.get(id);
  let input = raw.trim();
  if (!platform || !input || input.length > 300) return null;

  if (id === 'phone' || id === 'whatsapp') {
    input = input.replace(/^(https?:\/\/)?wa\.me\//, '').replace(/[\s().+-]/g, '');
    return platform.handle!.test(input) ? input : null;
  }
  if (platform.handle && id !== 'email') {
    const url = input.includes('/') ? parseUrl(input) : null;
    if (url) {
      if (!onHost(url, platform.hosts ?? [])) return null;
      if (!platform.url) return url.href;
      const parts = decodeURI(url.pathname).split('/').filter(Boolean);
      const tail = parts.length > 1 && ['in', 'add', 'c', 'user'].includes(parts[0]!) ? parts[1] : parts[0];
      input = tail ?? '';
    }
    input = input.replace(/^@/, '');
  }
  if (platform.handle) return platform.handle.test(input) ? input : null;

  const url = parseUrl(input);
  if (!url || (platform.hosts && !onHost(url, platform.hosts))) return null;
  return url.href;
}

/** Null means there is nothing to open, e.g. a Discord username: show it as text. */
export function linkUrl(id: string, value: string): string | null {
  const platform = byId.get(id);
  if (!platform) return null;
  if (platform.url) return platform.url(id === 'email' ? value : encodeURIComponent(value));
  return parseUrl(value) && value.includes('/') ? parseUrl(value)!.href : null;
}

export function linkLabel(id: string, value: string): string {
  if (id === 'phone' || id === 'whatsapp') return `+${value}`;
  if (id === 'email' || id === 'linkedin') return value;
  const url = value.includes('/') ? parseUrl(value) : null;
  if (url) return (url.hostname.replace(/^www\./, '') + url.pathname).replace(/\/$/, '');
  return id === 'discord' ? value : `@${value}`;
}
