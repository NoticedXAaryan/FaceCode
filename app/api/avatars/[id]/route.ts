import { q } from '@/lib/db';
import { HttpError, publicRoute, uuid } from '@/lib/http';

/** Anyone given the unguessable address can load the photo, like most social apps. */
export const GET = publicRoute<{ id: string }>(async ({ params }) => {
  const [row] = await q<{ mime: string; data: Uint8Array }>('select mime, data from fc.avatars where id = $1', [uuid(params.id)]);
  if (!row) throw new HttpError(404, 'Not found.');
  return new Response(new Uint8Array(row.data), {
    headers: { 'Content-Type': row.mime, 'Cache-Control': 'private, max-age=86400, immutable' },
  });
});
