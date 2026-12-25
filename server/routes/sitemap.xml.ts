import { profile, SITE_URL } from "../../app/data/profile";

export default defineEventHandler((event) => {
  const { updatedAt, cvUpdatedAt } = useRuntimeConfig(event).public;
  setHeader(event, "content-type", "application/xml; charset=utf-8");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
    <lastmod>${updatedAt}</lastmod>
  </url>
  <url>
    <loc>${profile.cv}</loc>
    <lastmod>${cvUpdatedAt}</lastmod>
  </url>
</urlset>
`;
});
