import { createAudienceHandler } from '../../../lib/cloudflareAudience.js';

export const dynamic = 'force-dynamic';

const handleAudience = createAudienceHandler({
  getCredentials: () => ({
    token: process.env.CLOUDFLARE_ANALYTICS_TOKEN,
    zone: process.env.CLOUDFLARE_ZONE_MANISHSINGH_TECH,
  }),
});

export async function GET() {
  return handleAudience();
}
