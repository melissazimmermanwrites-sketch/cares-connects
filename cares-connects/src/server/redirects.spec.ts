import express from 'express';
import { legacyRedirects } from './redirects';

async function get(path: string): Promise<{ status: number; location: string | null }> {
  const app = express();
  app.use(legacyRedirects);
  const server = app.listen(0);
  const port = (server.address() as { port: number }).port;
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: 'manual' });
    return { status: res.status, location: res.headers.get('location') };
  } finally {
    server.close();
  }
}

describe('old LeadConnector addresses', () => {
  it('send /home to the home page', async () => {
    expect(await get('/home')).toEqual({ status: 301, location: '/' });
  });

  it('send /find-help to search', async () => {
    expect(await get('/find-help')).toEqual({ status: 301, location: '/find' });
  });

  it('send /post/<name> to the same post on the blog', async () => {
    expect(await get('/post/quiet-gem-compassion-lincoln')).toEqual({
      status: 301,
      location: '/blog/quiet-gem-compassion-lincoln',
    });
  });
});

describe('listings replaced by a guide', () => {
  const guide = { status: 301, location: '/blog/get-paid-to-care-for-a-family-member-ihss' };

  it('sends the combined IHSS listing to the IHSS guide, with or without its name', async () => {
    expect(await get('/resource/181-in-home-supportive-services-ihss-placer-and-sacramento-counties')).toEqual(guide);
    expect(await get('/resource/181')).toEqual(guide);
  });

  it('leaves other listings alone', async () => {
    expect((await get('/resource/1810-another-listing')).status).toBe(404);
    expect((await get('/resource/281')).status).toBe(404);
  });
});
