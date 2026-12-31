import { tx } from '@/lib/db';
import { parse, rateLimit, userRoute } from '@/lib/http';
import { links } from '@/lib/validation';

export const PUT = userRoute(async ({ req, user }) => {
  await rateLimit(`links:${user.id}`, 60, 600);
  const body = await parse(req, links);
  await tx(async (q) => {
    // Two saves at once would otherwise both insert.
    await q('select 1 from fc.users where id = $1 for update', [user.id]);
    await q('delete from fc.links where user_id = $1', [user.id]);
    for (const [i, link] of body.links.entries()) {
      await q('insert into fc.links (user_id, platform, value, visibility, position) values ($1, $2, $3, $4, $5)', [
        user.id,
        link.platform,
        link.value,
        link.visibility,
        i,
      ]);
    }
  });
});
