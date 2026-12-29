/**
 * Read-only: runs the seeker test set (the Scorecard's 50 searches) and the harder searches
 * against the live site. Run it any time through "Run data fix"; it changes nothing and never
 * writes a search record.
 */
import { HARDER_CASES, runCases, SEEKER_CASES } from '../seeker-test-set.mts';

const BASE = 'https://caresconnects.org';
console.log('Seeker test set (the Scorecard number)\n');
await runCases(BASE, SEEKER_CASES);
console.log('\nHarder searches (scored separately)\n');
await runCases(BASE, HARDER_CASES);
