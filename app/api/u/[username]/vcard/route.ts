import { requestOrigin } from '@/lib/auth';
import { HttpError, publicRoute } from '@/lib/http';
import { getCard } from '@/lib/people';
import { linkUrl } from '@/lib/platforms';

const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

export const GET = publicRoute<{ username: string }>(async ({ params, user }) => {
  const card = await getCard(user?.id ?? null, params.username);
  if (!card) throw new HttpError(404, 'We can’t find that person.');
  const [first, ...rest] = card.name.split(' ');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${esc(rest.join(' '))};${esc(first!)};;;`,
    `FN:${esc(card.name)}`,
    card.headline && `TITLE:${esc(card.headline)}`,
    card.bio && `NOTE:${esc(card.bio)}`,
    `URL:${await requestOrigin()}/u/${card.username}`,
    ...card.links.map((l) => {
      if (l.platform === 'phone' || l.platform === 'whatsapp') return `TEL;TYPE=CELL:+${l.value}`;
      if (l.platform === 'email') return `EMAIL:${esc(l.value)}`;
      const url = linkUrl(l.platform, l.value);
      return url && `URL:${url}`;
    }),
    'END:VCARD',
  ];
  return new Response(lines.filter(Boolean).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${card.username}.vcf"`,
      'Cache-Control': 'no-store',
    },
  });
});
