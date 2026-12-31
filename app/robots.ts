import type { MetadataRoute } from 'next';

/** Cards and invites say "noindex" themselves. They aren't blocked here, or invite links would lose their preview in chats. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: '/api/' } };
}
