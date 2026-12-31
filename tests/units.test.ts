import { describe, expect, it } from 'vitest';
import { linkLabel, linkUrl, normaliseLink } from '@/lib/platforms';
import { safeNext } from '@/lib/validation';

describe('links', () => {
  it.each([
    ['instagram', '@maya.k', 'https://instagram.com/maya.k'],
    ['instagram', 'https://www.instagram.com/maya.k/?hl=en', 'https://instagram.com/maya.k'],
    ['linkedin', 'linkedin.com/in/maya-k-123/', 'https://www.linkedin.com/in/maya-k-123'],
    ['linkedin', 'maya-k', 'https://www.linkedin.com/in/maya-k'],
    ['x', 'twitter.com/maya', 'https://x.com/maya'],
    ['snapchat', 'snapchat.com/add/mayak', 'https://www.snapchat.com/add/mayak'],
    ['tiktok', 'https://www.tiktok.com/@maya', 'https://www.tiktok.com/@maya'],
    ['whatsapp', '+91 98765-43210', 'https://wa.me/919876543210'],
    ['phone', '(415) 555-0100', 'tel:+4155550100'],
    ['email', 'maya@example.com', 'mailto:maya%40example.com'],
    ['website', 'maya.design/work', 'https://maya.design/work'],
    ['spotify', 'open.spotify.com/user/maya', 'https://open.spotify.com/user/maya'],
    ['discord', 'https://discord.gg/abc', 'https://discord.gg/abc'],
  ])('%s: %s', (id, input, url) => expect(linkUrl(id, normaliseLink(id, input)!)).toBe(url.replace('%40', '@')));

  it.each([
    ['website', 'javascript:alert(1)'],
    ['website', 'data:text/html,x'],
    ['website', 'https://user:pass@bank.example'],
    ['instagram', 'https://evil.example/maya'],
    ['instagram', 'https://instagram.com.evil.example/maya'],
    ['spotify', 'https://evil.example'],
    ['x', 'way_too_long_for_a_handle'],
    ['phone', 'call me'],
    ['email', 'a@b.co?bcc=x@y.z'],
    ['myspace', 'tom'],
  ])('refuses %s: %s', (id, input) => expect(normaliseLink(id, input)).toBeNull());

  it('shows a Discord username as text', () => {
    expect(linkUrl('discord', normaliseLink('discord', 'maya.k')!)).toBeNull();
    expect(linkLabel('discord', 'maya.k')).toBe('maya.k');
  });
});

it('only follows ?next= to this site', () => {
  expect(safeNext('/join/abc?x=1')).toBe('/join/abc?x=1');
  for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', '/api/auth/logout', '/\t/evil', undefined]) {
    expect(safeNext(bad)).toBe('/circles');
  }
});
