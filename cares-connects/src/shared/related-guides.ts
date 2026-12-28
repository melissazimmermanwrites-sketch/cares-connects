import type { RelatedGuide } from './blog';

/** A live post as the picker needs it; `links` are the listing ids its text links to. */
export interface GuideCandidate extends RelatedGuide {
  description: string;
  categories: string[];
  links: number[];
}

export interface GuideContext {
  /** The listing being viewed, if any. */
  resource?: number;
  /** Category names. Empty with no listing (a county page) means any topic. */
  categories: string[];
  /** County slugs the page covers; empty means no county limit. */
  counties: string[];
}

export const MAX_RELATED_GUIDES = 3;

/** Listing ids linked from a post's Markdown, as /resource/12, /resource/12-name or the full address. */
export function linkedListings(body: string): number[] {
  return [...new Set([...body.matchAll(/\]\((?:https:\/\/caresconnects\.org)?\/resource\/(\d+)[^)]*\)/g)].map((m) => Number(m[1])))];
}

/**
 * The counties a guide is about, from its title and summary. Naming neither means it applies to both,
 * so a Sacramento-only guide isn't offered on a Placer page.
 */
export function guideCounties(guide: { title: string; description: string }): string[] {
  const text = `${guide.title} ${guide.description}`.toLowerCase();
  const named = ['placer', 'sacramento'].filter((c) => text.includes(c));
  return named.length ? named : ['placer', 'sacramento'];
}

/** Guides that link to this listing first, then guides on the same topic; `guides` come newest first. */
export function relatedGuides(guides: readonly GuideCandidate[], ctx: GuideContext): RelatedGuide[] {
  const wanted = new Set(ctx.categories.map((c) => c.toLowerCase()));
  const anyTopic = ctx.resource === undefined && wanted.size === 0;
  const links = (g: GuideCandidate) => ctx.resource !== undefined && g.links.includes(ctx.resource);
  const inCounty = (g: GuideCandidate) => !ctx.counties.length || guideCounties(g).some((c) => ctx.counties.includes(c));
  const onTopic = (g: GuideCandidate) => anyTopic || g.categories.some((c) => wanted.has(c.toLowerCase()));
  return [...guides.filter(links), ...guides.filter((g) => !links(g) && inCounty(g) && onTopic(g))]
    .slice(0, MAX_RELATED_GUIDES)
    .map(({ slug, title }) => ({ slug, title }));
}
