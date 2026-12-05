import { describe, expect, it } from 'vitest';
import { crawlerSearchBlock, isCrawler, shouldNoindex, wwwRedirect } from './robots';

describe('shouldNoindex', () => {
  it('hides every Netlify address, at any path', () => {
    expect(shouldNoindex('caresconnects.netlify.app', '/')).toBe(true);
    expect(shouldNoindex('caresconnects.netlify.app', '/find')).toBe(true);
    expect(shouldNoindex('deploy-preview-7--caresconnects.netlify.app', '/')).toBe(true);
    expect(shouldNoindex('develop--caresconnects.netlify.app', '/')).toBe(true);
  });

  it('ignores case and port in the host', () => {
    expect(shouldNoindex('CaresConnects.Netlify.App', '/')).toBe(true);
    expect(shouldNoindex('caresconnects.netlify.app:443', '/')).toBe(true);
  });

  it('keeps the real site public', () => {
    expect(shouldNoindex('caresconnects.org', '/')).toBe(false);
    expect(shouldNoindex('www.caresconnects.org', '/find')).toBe(false);
    expect(shouldNoindex('cares-connects.example.workers.dev', '/')).toBe(false);
    expect(shouldNoindex(undefined, '/')).toBe(false);
  });

  it('is not fooled by hosts that only look like Netlify', () => {
    expect(shouldNoindex('netlify.app.caresconnects.org', '/')).toBe(false);
    expect(shouldNoindex('caresconnectsnetlify.app', '/')).toBe(false);
  });

  it('still hides admin and API paths everywhere', () => {
    expect(shouldNoindex('caresconnects.org', '/admin')).toBe(true);
    expect(shouldNoindex('caresconnects.org', '/admin/login')).toBe(true);
    expect(shouldNoindex('caresconnects.org', '/api/resources')).toBe(true);
  });

  it('still honours NOINDEX=true for other test deploys', () => {
    expect(shouldNoindex('caresconnects.org', '/', 'true')).toBe(true);
    expect(shouldNoindex('caresconnects.org', '/', 'false')).toBe(false);
  });
});

describe('wwwRedirect', () => {
  it('sends www to the same path on the main domain', () => {
    expect(wwwRedirect('www.caresconnects.org', '/resource/5-x?a=1')).toBe(
      'https://caresconnects.org/resource/5-x?a=1',
    );
    expect(wwwRedirect('WWW.caresconnects.org:443', '/')).toBe('https://caresconnects.org/');
  });
  it('leaves other hosts alone', () => {
    expect(wwwRedirect('caresconnects.org', '/')).toBeNull();
    expect(wwwRedirect('cares-connects.caresconnects.workers.dev', '/')).toBeNull();
    expect(wwwRedirect(undefined, '/')).toBeNull();
  });
});

describe('isCrawler', () => {
  it('spots search engines, SEO tools and AI crawlers', () => {
    for (const ua of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
      'Mozilla/5.0 (compatible; SemrushBot-SA/0.97; +http://www.semrush.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
      'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
      'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36',
    ])
      expect(isCrawler(ua)).toBe(true);
  });

  it('leaves people and plain clients alone', () => {
    for (const ua of [
      undefined,
      '',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Linux; Android 13; CUBOT KingKong Power) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      'node',
    ])
      expect(isCrawler(ua)).toBe(false);
  });
});

describe('crawlerSearchBlock', () => {
  const bot = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
  const person = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

  it('sends crawlers from a search page to plain /find, and refuses them the search API', () => {
    expect(crawlerSearchBlock(bot, '/find', 'food')).toEqual({ redirect: '/find' });
    expect(crawlerSearchBlock(bot, '/api/resources', 'food')).toEqual({ status: 403 });
  });

  it('lets crawlers read everything that is not a search', () => {
    expect(crawlerSearchBlock(bot, '/find', undefined)).toBeNull();
    expect(crawlerSearchBlock(bot, '/find', '  ')).toBeNull();
    expect(crawlerSearchBlock(bot, '/api/resources', undefined)).toBeNull();
    expect(crawlerSearchBlock(bot, '/category/food', undefined)).toBeNull();
  });

  it('never stops a person searching', () => {
    expect(crawlerSearchBlock(person, '/find', 'food')).toBeNull();
    expect(crawlerSearchBlock(person, '/api/resources', 'food')).toBeNull();
  });
});
