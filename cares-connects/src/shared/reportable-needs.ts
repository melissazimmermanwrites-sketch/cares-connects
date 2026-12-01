/**
 * Categories that are safe to name in outside analytics (Google Analytics, the chat's event
 * counter). Everything else, such as domestic violence, suicide prevention, immigration or
 * substance use, is reported only as "other", because those services record a visitor ID and
 * region, and a sensitive need should never be tied to them, even loosely.
 */
export const REPORTABLE_NEEDS: ReadonlySet<string> = new Set([
  'food',
  'clothing',
  'household-goods',
  'shelter-and-housing',
  'transportation',
  'job-assistance',
  'financial-aid',
  'education',
  'mentorship',
  'youth-activities',
  'parenting-resources',
  'community-services',
  'small-business',
  'pet-health-and-rescue',
  'donation-and-volunteer',
]);
