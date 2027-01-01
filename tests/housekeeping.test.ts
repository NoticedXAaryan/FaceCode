import { expect, it } from 'vitest';
import { q } from '@/lib/db';
import { housekeeping } from '@/lib/housekeeping';
import { person } from './helpers';

const faces = async () => (await q<{ username: string }>('select u.username from fc.faces f join fc.users u on u.id = f.user_id order by 1')).map((r) => r.username);
const count = async (table: string) => (await q<{ n: number }>(`select count(*)::int as n from fc.${table}`))[0]!.n;

it('erases the faces of people who stopped using FaceCode, and nobody else’s', async () => {
  const gone = await person('gone', 1);
  const here = await person('here', 2);
  await q(`update fc.users set last_seen_at = now() - interval '11 months' where id = $1`, [here.id]);
  await q(`update fc.users set last_seen_at = now() - interval '13 months' where id = $1`, [gone.id]);
  await housekeeping();
  expect(await faces()).toEqual(['here']);
});

it('runs when someone signs in, and signing in counts as using it', async () => {
  const back = await person('back', 3);
  await q(`update fc.users set last_seen_at = now() - interval '13 months' where username = 'here'`);
  await q(`update fc.users set last_seen_at = now() - interval '11 months' where id = $1`, [back.id]);
  const { createSession } = await import('@/lib/auth');
  await createSession(back.id);
  await q(`update fc.users set last_seen_at = last_seen_at - interval '2 months' where id = $1`, [back.id]);
  await housekeeping();
  expect(await faces()).toEqual(['back']);
});

it('forgets who recognised whom, old activity and visitor addresses', async () => {
  const [a, b] = await q<{ id: string }>('select id from fc.users limit 2');
  const add = async (days: number, x: string, y: string) => {
    await q('insert into fc.recognitions (scanner_id, subject_id, last_at) values ($1, $2, now() - make_interval(days => $3))', [x, y, days]);
    await q(`insert into fc.notifications (user_id, actor_id, type, created_at) values ($1, $2, 'recognised', now() - make_interval(days => $3))`, [x, y, days]);
    await q('insert into fc.rate_limits (key, window_start) values ($1, now() - make_interval(days => $2))', [`test:${days}`, days]);
  };
  await q('delete from fc.rate_limits');
  await add(91, a!.id, b!.id);
  await add(0, b!.id, a!.id);
  await housekeeping();
  expect([await count('recognitions'), await count('notifications'), await count('rate_limits')]).toEqual([1, 1, 1]);
});
