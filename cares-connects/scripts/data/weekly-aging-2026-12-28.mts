/**
 * Weekly listings expansion (2026-12-28), Aging Adult. Adds 12 PRE-APPROVED listings
 * (Melissa, Dec 5: government program, registered nonprofit or religious org; own site shows the
 * category; active within three months). Every other candidate went to the review sheet
 * "CARES weekly additions review 2026-12-28". Copy of weekly-medical-2026-12-21.mts.
 * Stops on a name, EIN or exact website match; a shared website domain or phone is printed as a NOTE.
 *   npm run data -- scripts/data/weekly-aging-2026-12-28.mts            # dry run
 *   npm run data -- scripts/data/weekly-aging-2026-12-28.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: weekly-aging-2026-12-28.mts';
const now = new Date();

interface NewListing {
  name: string;
  ein: string | null;
  website: string;
  phone: string | null;
  address: string | null;
  mission: string;
  services: string;
  notes: string;
  internalNotes: string;
  counties: ('placer' | 'sacramento')[];
  statewide: boolean;
  status: 'verified' | 'needs_verification';
  sharedDomainOk?: boolean;
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    "name": "Senior Center of Elk Grove",
    "ein": "942665377",
    "website": "https://thesceg.com/programs",
    "phone": "(916) 685-3160",
    "address": "8230 Civic Center Drive, Suite 140, Elk Grove, CA 95757",
    "mission": "A nonprofit senior center in Elk Grove with classes, games, support groups and a resource center for adults 50 and over.",
    "services": "Classes and activities for adults 50 and over: exercise, dance, and arts and crafts classes; enrichment classes such as improv, Spanish and a writers group; group games including bingo, mahjong, cards and bunco; support and talk groups; and a resource center with information on local services. Caregivers and family members are welcome, and you do not need to live in Elk Grove. Membership is $50 a year, and some programs have a $2 fee or a supply fee. Call (916) 685-3160 or email admin@thesceg.org.",
    "notes": "The center does not provide rides. For transportation, it points people to SacRT and Paratransit, (916) 321-2877.",
    "internalNotes": "Sources: https://thesceg.com/about-us (501(c)(3) self-funded nonprofit senior center, serves 50 and over), https://thesceg.com/programs, https://thesceg.com/faqs%2Finformation (no transportation, refers to SacRT and Paratransit 916-321-2877; no Elk Grove residency needed), https://thesceg.com/membership-1 ($50 a year, $2 per program). Phone (916) 685-3160, admin@thesceg.org, 8230 Civic Center Dr Ste 140, Elk Grove 95757. Registration: nonprofit, EIN 94-2665377 (IRS discovery, Big Day of Giving, GuideStar). Active presence: own site footer says Copyright 2025, so activity comes from other sites: eldercm.com event at the Senior Center of Elk Grove, Spruce Room, Oct 6, 2026; elkgrove.gov calendar, Senior Center of Elk Grove board meeting Nov 16, 2026. Hours not stated on its pages. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): registered nonprofit, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "exercise classes",
      "social activities",
      "support groups",
      "caregivers",
      "elk grove",
      "sacramento county"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "Cordova Recreation and Park District (Neil Orchard Senior Activities Center)",
    "website": "https://www.cordovarpd.gov/201/Active-Adults-Seniors",
    "phone": "(916) 366-3133",
    "address": "3480 Routier Road, Sacramento, CA",
    "mission": "The Cordova Recreation and Park District senior center, with classes, lunches, games and day trips for older adults in the Rancho Cordova area.",
    "services": "Classes and activities for adults 50 and over at the Neil Orchard Senior Activities Center: senior exercise, tai chi, Zumba Gold and line dance; ceramics, jewelry and card making; one-on-one technology help; billiards, bingo, cards and a garden club; free presentations; and Get Up and Go motorcoach day trips. A Green Thumb lunch is served on Wednesdays at 11:30 AM; call (916) 366-3133 to reserve and ask about the current price. Membership is $10 a year and is not required; non-members pay a little more per class. Open Monday to Thursday, 7:30 AM to 4:30 PM, and Friday, 7:30 AM to 3:30 PM. The monthly newsletter on the district website has the full calendar.",
    "notes": "The center closes for the winter holidays, from late December to early January.",
    "internalNotes": "Sources: https://www.cordovarpd.gov/201/Active-Adults-Seniors (current page; the site moved to a new layout, older ?p= and /wp-content/ URLs are outdated), https://www.cordovarpd.gov/293/Senior-Center-Newsletters (monthly 2026 issues through December), https://www.cordovarpd.gov/DocumentCenter/View/2264/NOSAC-December-Newsletter (DECEMBER 2026 calendar; Green Thumb Lunch Wednesdays, $8 lunch, $6 bingo, $14 both; RSVP 916-366-3133; closed Dec 21 to Jan 1), https://www.cordovarpd.gov/DocumentCenter/View/1242/Current-District-Recreation-Guide (FALL/WINTER GUIDE 2026-2027; hours; 50+ classes; membership $10, non-members $5 more per class; guide says lunch Wed and Fri, newsletter says Wed only, so Wednesday used and no price given). The newsletter gives both 95826 and 95827 as the ZIP for 3480 Routier Road, so no ZIP listed. Registration: park district (.gov). Active presence: December 2026 newsletter. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "senior lunch",
      "exercise classes",
      "day trips",
      "government",
      "rancho cordova",
      "sacramento county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "City of Folsom (Folsom Senior Center)",
    "website": "https://www.folsom.ca.us/government/parks-recreation/facilities/senior-center",
    "phone": "(916) 461-6601",
    "address": "48 Natoma Street, Folsom, CA 95630",
    "mission": "The City of Folsom senior center, with a lunch program, classes, support groups and trips for adults 55 and over.",
    "services": "City senior center for adults 55 and over. A senior lunch program is served from 11:30 AM to 12:30 PM; sign up with an intake form at the front desk or by calling (916) 461-6674. Activities include fitness classes (functional fitness, chair yoga, Zumba Gold, Better Balance), mindfulness, art and singing, one-on-one technology help, bridge, pinochle, mah jongg and bingo, workshops, special events and senior van day trips. Support groups meet for grief, Alzheimer's and Parkinson's. HICAP Medicare counseling is available on Tuesdays by appointment at (916) 376-8915. Many activities are free; some have a fee. Open Monday to Thursday, 9 AM to 4:30 PM, and Friday, 9 AM to noon.",
    "notes": "Email: folsomseniorcenter@folsom.ca.us. The seasonal Activity Guide on the city website lists current classes.",
    "internalNotes": "Sources: https://www.folsom.ca.us/government/parks-recreation/facilities/senior-center (55+, 48 Natoma St, phone 916-461-6601, hours, email), senior calendar https://www.folsom.ca.us/home/showpublisheddocument/23804/639058748387670000 (February 2026; phone (916) 461-6674, also the lunch intake line; lunch 11:30 to 12:30; activities, support groups, HICAP Tuesdays 916-376-8915). The two pages give different phones; the facility page number is listed, the calendar number is given for lunch. Registration: City of Folsom (.gov). Active presence: https://www.folsom.ca.us/government/parks-recreation/recreation/rec-guide shows the current Fall 2026 Activity Guide. No senior calendar newer than Feb 2026 was found. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "senior lunch",
      "exercise classes",
      "support groups",
      "medicare counseling",
      "government",
      "folsom",
      "sacramento county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "City of Galt (Senior Activities, Chabolla Community Center)",
    "website": "https://www.cityofgalt.org/government/parks-recreation/activities/senior-activities",
    "phone": "(209) 366-7180",
    "address": "600 Chabolla Avenue, Galt, CA 95632",
    "mission": "City of Galt Parks and Recreation classes and activities for adults 55 and over.",
    "services": "City recreation programs for adults 55 and over at the Chabolla Community Center: senior social games, bingo on Mondays from 1 to 3 PM (free), line dancing (free), A Matter of Balance fall prevention classes, fraud and scam workshops, painting, crochet, tai chi and low-cost fitness classes such as Fitness in a Chair. Some classes have a small fee. Hot lunches for Sacramento County residents 60 and over are served at the Galt All Seasons Cafe, Monday to Friday; call (209) 745-7332. For the current schedule, call Galt Parks and Recreation at (209) 366-7180 or email galtpandr@cityofgalt.org.",
    "notes": "The city email newsletter lists upcoming senior classes. Home-delivered meals come from Meals on Wheels by ACC, (916) 444-9533.",
    "internalNotes": "Sources: https://www.cityofgalt.org/government/parks-recreation/activities/senior-activities (program page; looks stale, Fall 2025 fliers), City of Galt GovDelivery bulletin https://content.govdelivery.com/accounts/CAGALT/bulletins/436af01 sent 12/18/2026 (senior programs 55+ at Chabolla: Senior Social Games alternating Fridays from Jan 8, A Matter of Balance, scams workshop Jan 14, Senior Paint by Number, senior crochet), bulletin 42c5b59 of Sep 25, 2026 (senior watercolor and paint by number Oct to Dec 2026). Bingo Mondays 1 to 3 free; line dancing free; T'ai Chi; Fitness in a Chair $1. Galt All Seasons Cafe Mon to Fri, (209) 745-7332, hot lunches for Sacramento County seniors 60+. Parks and Rec (209) 366-7180. Classes are at 610 Chabolla Ave. Registration: City of Galt (government). Active presence: city bulletin Dec 18, 2026. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior activities",
      "senior lunch",
      "exercise classes",
      "fall prevention",
      "government",
      "galt",
      "sacramento county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "City of Citrus Heights (Senior Center)",
    "website": "https://citrusheights.net/1215/Senior-Center",
    "phone": "(916) 727-5400",
    "address": "6300 Fountain Square Drive, Citrus Heights, CA 95621",
    "mission": "The City of Citrus Heights senior center, a place for older adults to meet for cards, games, meals and weekly groups.",
    "services": "City senior center in the Senior Room at the Citrus Heights Community Center, with about a dozen weekly groups for cards, games, meals and socializing. The city also lists nearby senior lunches: the All Seasons Cafe at Crosswoods Community Center (6742 Auburn Boulevard), Tuesday, Thursday and Friday, 11:30 AM to 12:30 PM, and a Tuesday and Thursday lunch at the Veterans Community Center (6921 Sylvan Road) for a $3 donation. Meals on Wheels by ACC delivers meals to people 60 and over, (916) 444-9533. Call (916) 727-5400 for the weekly group schedule.",
    "notes": "Sunrise Recreation and Park District also offers fitness classes and trips for older adults in Citrus Heights.",
    "internalNotes": "Sources: https://citrusheights.net/1215/Senior-Center (Senior Room, Community Center, 6300 Fountain Square Dr; 916-727-5400; says 8am to 4pm), https://www.citrusheights.net/622/Senior-Services (9am to 4pm; lunch referrals: All Seasons Cafe at Crosswoods 6742 Auburn Blvd Tue/Thu/Fri 11:30 to 12:30; Veterans Community Center 6921 Sylvan Rd Tue/Thu $3 donation; Meals on Wheels by ACC; Sunrise RPD; Area 4), https://www.citrusheights.net/486/Senior-Resources. Hours differ between pages, so none listed. Registration: City of Citrus Heights (government; council report names staff lead). Active presence: citizenportal.ai article dated Nov 11, 2026 on the Nov 10, 2026 City Council meeting, Senior Center planning Thrive 2027 (12+ events from January 2027), about 136 attendees across about 11 weekly groups. City pages have no dates. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "senior lunch",
      "social activities",
      "government",
      "citrus heights",
      "sacramento county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "Seniors First (Lincoln Senior Center)",
    "website": "https://seniorsfirst.org/lincoln-senior-center/",
    "phone": "(530) 889-9500",
    "address": "391 H Street, Lincoln, CA 95648",
    "mission": "A weekday senior center and lunch program in Lincoln, run by Seniors First, a Placer County nonprofit for older adults.",
    "services": "A weekday senior center for adults 60 and over, open Monday to Friday, 10 AM to 1 PM. Lunch is served at 11 AM; reserve at least 72 hours ahead by calling (530) 889-9500. A contribution for the meal is voluntary and confidential. The center also has bingo, wellness events and a friendly place to meet others.",
    "notes": "Closed on weekends. Email: lincolnseniorcenter@gmail.com.",
    "internalNotes": "Source: https://seniorsfirst.org/lincoln-senior-center/ (391 H Street, Lincoln 95648; Mon to Fri 10am to 1pm; lunch 11am; 60+; reserve 72 hours ahead at (530) 889-9500; voluntary confidential contribution; bingo, wellness events; lincolnseniorcenter@gmail.com; Seniors First EIN 68-0430154 shown on the page; Copyright 2026; year-end appeal for the 2026 tax year). Run by Seniors First (nonprofit), not the City of Lincoln. A 2019 Roseville Today article gives old phones (916) 917-1237 and (530) 878-5718, not used. EIN not set on this listing because other Seniors First listings (#387 to #391) share the org. Registration: nonprofit 501(c)(3). Active presence: 2026 copyright. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): registered nonprofit, own site shows the category, active presence shown above.",
    "counties": [
      "placer"
    ],
    "categories": [
      "aging-adult",
      "food"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "senior lunch",
      "congregate meals",
      "social activities",
      "lincoln",
      "placer county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "Placer County Health and Human Services (Healthy Aging)",
    "website": "https://www.placer.ca.gov/10058/Healthy-Aging",
    "phone": "(530) 889-7140",
    "address": "11434 B Avenue, Auburn, CA 95603",
    "mission": "A Placer County Public Health program that offers free classes and resources to help older adults stay healthy and independent.",
    "services": "Free classes and presentations on healthy aging for older adults and caregivers, virtual dementia tours that help caregivers understand what dementia feels like, a newsletter, and a local healthy aging coalition. Call the Healthy Aging line at (530) 889-7140 to sign up for a class. The 2027 class schedule will be posted on the program page.",
    "notes": "For other help for older adults in Placer County, you can also call 2-1-1.",
    "internalNotes": "Source: https://www.placer.ca.gov/10058/Healthy-Aging (public health program; free classes and presentations, virtual dementia tours, newsletter, coalition, resources; Healthy Aging line (530) 889-7140; class Nov 19, 2026, 10:00 to 12:30 at the HHS Center Cordova Room, Auburn; 2027 schedule coming soon; points to 211 Placer). placer.ca.gov/healthyaging returned an error. Address is the Auburn HHS office, 11434 B Ave. Registration: Placer County (.gov). Active presence: class dated Nov 19, 2026. Same domain as other placer.ca.gov listings. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "healthy aging",
      "dementia",
      "caregivers",
      "free classes",
      "government",
      "auburn",
      "placer county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "California Health Collaborative (Multipurpose Senior Services Program, MSSP)",
    "ein": "942862660",
    "website": "https://healthcollaborative.org/program/multipurpose-senior-services-program-mssp/",
    "phone": "(888) 752-6777",
    "address": "7311 Greenhaven Drive, Suite 270, Sacramento, CA 95831",
    "mission": "A nonprofit that runs the state Multipurpose Senior Services Program in Sacramento and Placer counties, helping frail older adults on Medi-Cal stay safely at home instead of moving to a nursing home.",
    "services": "Free care management for adults 60 and over who have Medi-Cal and need the level of care a nursing home gives, but want to keep living at home. A care manager helps arrange services such as adult day care, minor home repairs for homeowners, chore and personal care help, respite for caregivers, non-emergency rides, meals, emergency response devices and hygiene supplies. You need active Medi-Cal with a qualifying aid code, and you cannot be in another Medi-Cal home and community-based waiver program at the same time. Call the care management team at (888) 752-6777, or the Sacramento office at (916) 374-7739. A referral form is on the program page.",
    "notes": "MSSP is a state Medi-Cal waiver program. In Sacramento and Placer counties it is run by the California Health Collaborative.",
    "internalNotes": "Sources: https://healthcollaborative.org/program/multipurpose-senior-services-program-mssp/ (MSSP site for Alpine, Colusa, El Dorado, Placer, Sacramento, Sutter, Yolo and Yuba; Care Management 888-752-6777; Sacramento office 7311 Greenhaven Dr Ste 270, 916-374-7739; referral form PDF; services list; footer 2026; modified Oct 9, 2026), https://aging.ca.gov/Programs_and_Services/Multipurpose_Senior_Services_Program/ (60+, Medi-Cal with qualifying aid code, certifiable for nursing facility care, not in another 1915(c) waiver), CDA county pages for Placer and Sacramento both list California Health Collaborative. DHCS MSSP page modified July 17, 2026 (statewide cap 11,370, no waitlist mentioned). Registration: nonprofit 501(c)(3), EIN 94-2862660 (Fresno; FY2025 990 filed May 15, 2026, ProPublica). Active presence: 2026 footer and Oct 9, 2026 update. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): registered nonprofit, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "categories": [
      "aging-adult",
      "in-home-help"
    ],
    "tags": [
      "seniors",
      "older adults",
      "medi-cal",
      "care management",
      "in-home services",
      "nursing home alternative",
      "caregivers",
      "respite care",
      "case management"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "Sutter Health (Sutter SeniorCare PACE)",
    "website": "https://sutterhealth.org/services/senior-geriatric/senior-pace",
    "phone": "(833) 560-7223",
    "address": "444 North 3rd Street, Suite 150, Sacramento, CA 95811",
    "mission": "A program of Sutter Health, a nonprofit health system, that gives older adults in Sacramento County all their medical care and support services through one team so they can keep living at home.",
    "services": "PACE (Program of All-Inclusive Care for the Elderly) for adults 55 and over who live in its Sacramento County service area. One team handles medical care and care coordination, home health care, medication management, physical, occupational and speech therapy, podiatry, vision care, social work and fall prevention, plus an adult day health center with meals and shuttle rides. To find out if you qualify, call (833) 560-7223, Monday to Friday, 8 AM to 5 PM, or use the contact form on the website to talk with an enrollment coordinator.",
    "notes": "PACE serves part of Sacramento County by ZIP code and does not serve Placer County, so ask whether your address is in the service area.",
    "internalNotes": "Sources: https://sutterhealth.org/services/senior-geriatric/senior-pace, https://sutterhealth.org/pace, https://www.sutterhealth.org/find-location/facility/sutter-seniorcare-pace (adults 55+ in Sacramento County; 833-560-7223; 444 N 3rd St Ste 150, Sacramento 95811; Mon to Fri 8 to 5; services list; enrollment coordinator; Copyright 2026 Sutter Health; footer: not-for-profit mission). DHCS California PACE Plans July 2026 ZIP tracker (dhcs.ca.gov/fa/file/website-zip-code-tracker/): Sutter covers about 60 Sacramento County ZIPs (95608 to 95864), no Placer. DHCS letter dated Nov 3, 2026 accepted Sutter SeniorCare PACE's corrective action plan for late financial reports (no care-quality findings). Other PACE plans in the area (Habitat Health / Tungsten Health Sacramento LLC, InnovAge, WelbeHealth) not added: not confirmed nonprofit. Registration: Sutter Health, nonprofit health system. Active presence: 2026 copyright and Nov 3, 2026 DHCS letter. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): registered nonprofit, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult",
      "medical-and-dental-health",
      "in-home-help"
    ],
    "tags": [
      "seniors",
      "older adults",
      "pace",
      "medi-cal",
      "medicare",
      "adult day health",
      "in-home care",
      "care coordination",
      "sacramento county"
    ],
    "ein": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "California Department of Health Care Services (Assisted Living Waiver)",
    "website": "https://www.dhcs.ca.gov/services/long-term-care-alternatives-home-and-community-based-service-options/assisted-living-waiver/",
    "phone": null,
    "mission": "A Medi-Cal program that pays for assisted living care for people who would otherwise need a nursing home.",
    "services": "Medi-Cal pays for assisted living services so adults who need nursing-home level care can live in an assisted living facility or in subsidized public housing instead. Who qualifies: age 21 or older, full-scope Medi-Cal with no share of cost, care needs at the level of a nursing facility, and able to live safely in assisted living. The program pays for care services; you pay the facility for room and board. Sacramento County is in the program area; Placer County is not. To apply, contact one of the Care Coordination Agencies listed for Sacramento County on the DHCS website. Openings are limited and there is a waitlist.",
    "notes": "The program does not list a public phone number. Questions can go to ALWP.IR@dhcs.ca.gov.",
    "internalNotes": "Source: https://www.dhcs.ca.gov/services/long-term-care-alternatives-home-and-community-based-service-options/assisted-living-waiver/ (21+, full-scope Medi-Cal no share of cost, nursing facility level of care, RCFE/ARF or subsidized public housing, room and board paid by participant; 15 counties, Sacramento included, Placer not; apply through a Care Coordination Agency; slots limited, waitlist; ALWP.IR@dhcs.ca.gov; modified Oct 8, 2026; Copyright 2026; 2026 rates effective Jan 1, 2026). CCA list https://www.dhcs.ca.gov/services/long-term-care-alternatives-home-and-community-based-service-options/participating-care-coordination-agencies/ (modified Sep 16, 2026; 13 agencies for Sacramento, none for Placer). Individual CCAs not listed: many appear to be private businesses. Registration: California DHCS (.ca.gov). Active presence: page modified Oct 8, 2026. Same domain as other DHCS listings. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "assisted living",
      "medi-cal",
      "nursing home alternative",
      "long-term care",
      "government",
      "sacramento county"
    ],
    "ein": null,
    "address": null,
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "California Department of Aging (Aging and Adult Information Line)",
    "website": "https://aging.ca.gov/contact_us",
    "phone": "(800) 510-2020",
    "mission": "The state department that oversees services for older adults, people with disabilities and caregivers in California, through local Area Agencies on Aging.",
    "services": "A free statewide phone line for older adults, adults with disabilities, family members and caregivers. Calls to (800) 510-2020 are routed to your local Area Agency on Aging, which for Placer and Sacramento counties is the Agency on Aging Area 4. They can tell you about local services such as meals, caregiver support, Medicare counseling (HICAP), long-term care ombudsman help, senior employment training and other programs. The department's Find Services in My County page lists local contacts by county.",
    "notes": "The department's main office in Sacramento is (916) 419-7500; TTY (800) 735-2929.",
    "internalNotes": "Sources: https://aging.ca.gov/contact_us ((800) 510-2020 connects older Californians and caregivers to local information and assistance; calls automatically routed to the appropriate Area Agency on Aging; CDA 2880 Gateway Oaks Dr Ste 200, Sacramento 95833, (916) 419-7500, TTY (800) 735-2929), https://www.ca.gov/departments/133/services/1256/ (last updated 07/09/2026), https://aging.ca.gov/find_services_in_my_county and the Placer and Sacramento county pages (Area 4 Agency on Aging for both). Registration: California Department of Aging (.ca.gov). Active presence: CDA press releases dated Nov 5 and Nov 30, 2026 (https://www.aging.ca.gov/Newsroom/Press_Release). Overlaps #40 Agency on Aging Area 4 (the local agency the line routes to); listed separately because it is the state entry point. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "statewide": true,
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "information and referral",
      "caregivers",
      "disability",
      "area agency on aging",
      "government",
      "statewide"
    ],
    "ein": null,
    "address": null,
    "status": "verified",
    "sharedDomainOk": true
  },
  {
    "name": "Eskaton (Telephone Reassurance and Free Support Groups)",
    "ein": "942906307",
    "website": "https://discover.eskaton.org/resources/support-groups/",
    "phone": "(916) 334-1072",
    "address": "1640 Eskaton Loop, Roseville, CA 95747",
    "mission": "Free programs for older adults and caregivers from Eskaton, a nonprofit senior services organization based in the Sacramento area.",
    "services": "Telephone Reassurance: a volunteer calls you every day, 365 days a year, at no cost; call (916) 334-1072 to enroll. Free support groups and gatherings: a Dementia Support Group on second Tuesdays at Eskaton Gold River (11390 Coloma Road, Gold River); Pride Coffee and Convo for LGBTQ+ older adults on second and fourth Wednesdays (3225 Freeport Boulevard, Sacramento); a Memory Cafe on third Thursdays at Eskaton Village Roseville (1620 Eskaton Loop, Roseville); and an Enrichment Cafe on second Wednesdays in Lincoln (436 Lincoln Boulevard, Suite 108). Eskaton also co-hosts free arts programs at the Crocker Art Museum, including programs for people living with dementia; register through the Crocker.",
    "notes": "Eskaton also offers senior housing and paid in-home help. The programs listed here are free.",
    "internalNotes": "Sources: https://discover.eskaton.org/resources/support-groups/ (support groups and locations; Copyright 2026; modified July 30, 2026), https://www.eskaton.org/sites/default/files/file-attachments/telephone-reassurance.pdf (daily cost-free calls 365 days a year; enroll 916-334-1072; Eskaton Community Outreach, 1640 Eskaton Loop, Roseville 95747; undated), https://discover.eskaton.org/events/page/2/ (free public events Jan 13 to Feb 3, 2027, for example Art Rx with Crocker Art Museum Jan 16, 2027). No adult day health or Care Connections page found. Registration: nonprofit 501(c)(3), EIN 94-2906307 (IRS discovery; FY2024 990 filed Nov 13, 2025). Active presence: 2026 copyright and 2027 events posted. Checked Dec 28, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): registered nonprofit, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "categories": [
      "aging-adult",
      "in-home-help"
    ],
    "tags": [
      "seniors",
      "older adults",
      "telephone reassurance",
      "dementia",
      "support groups",
      "caregivers",
      "lgbtq",
      "memory cafe",
      "loneliness",
      "free"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true
  }
];
function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}
const domain = (u: string | null) => (u ? u.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase() : '');
const digits = (p: string | null) => (p ?? '').replace(/\D/g, '');

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

for (const n of NEW) {
  if (/—|–/.test(JSON.stringify(n))) fail(`dash character in ${n.name}`);
  if (n.tags.length < 5 || n.tags.length > 12 || n.tags.some((t) => t !== t.toLowerCase())) fail(`tags for ${n.name}`);
}
const all = await db.select({ id: resources.id, name: resources.name, ein: resources.ein, phone: resources.phone, website: resources.website, isActive: resources.isActive }).from(resources);
for (const n of NEW) {
  const url = (u: string | null) => (u ?? '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '').toLowerCase();
  const hit = all.filter((r) => r.name.toLowerCase() === n.name.toLowerCase() || (n.ein && r.ein === n.ein) || url(r.website) === url(n.website));
  if (hit.length) fail(`${n.name} already matches ${JSON.stringify(hit)}`);
  // Government and school sites host many programs, so a shared domain is printed for review, not a stop.
  for (const d of all.filter((r) => domain(r.website) === domain(n.website))) console.log(`NOTE ${n.name}: same domain as #${d.id} ${d.name} (${d.isActive ? 'active' : 'archived'})`);
  const phoneHit = n.phone ? all.filter((r) => digits(r.phone) === digits(n.phone)) : [];
  for (const p of phoneHit) console.log(`NOTE ${n.name}: shares phone with #${p.id} ${p.name} (${p.isActive ? 'active' : 'archived'})`);
}
const cs = await db.select().from(counties).where(inArray(counties.slug, ['placer', 'sacramento']));
if (cs.length !== 2) fail('county missing');
const slugs = [...new Set(NEW.flatMap((n) => n.categories))];
const cats = await db.select().from(categories).where(inArray(categories.slug, slugs));
if (cats.length !== slugs.length) fail(`category missing: ${slugs.filter((s) => !cats.some((c) => c.slug === s))}`);
const eins = NEW.flatMap((n) => (n.ein ? [n.ein] : []));
const disc = eins.length ? await db.select().from(discoveries).where(inArray(discoveries.ein, eins)) : [];

for (const n of NEW) {
  const d = disc.find((x) => x.ein === n.ein);
  console.log(`ADD "${n.name}" (${n.counties.join(', ')}${n.statewide ? ', statewide' : ''}; ${n.categories.join(', ')}; ${n.status})${d ? `; IRS discovery ${d.ein} (${d.status}) -> listed` : ''}`);
  for (const k of ['website', 'phone', 'address', 'mission', 'services', 'notes', 'internalNotes'] as const) console.log(`  ${k}: ${JSON.stringify(n[k])}`);
  console.log(`  tags: ${n.tags.join('; ')}`);
}

if (!apply) {
  console.log(`\n${NEW.length} listings. Dry run only. Re-run with --apply to make these changes.`);
  client.close();
} else {
  await db.transaction(async (tx) => {
    for (const n of NEW) {
      const [row] = await tx
        .insert(resources)
        .values({
          name: n.name,
          ein: n.ein,
          website: n.website,
          phone: n.phone,
          address: n.address,
          mission: n.mission,
          services: n.services,
          notes: n.notes,
          internalNotes: n.internalNotes,
          verificationStatus: n.status,
          verifiedAt: n.status === 'verified' ? now : null,
          isActive: true,
          statewide: n.statewide,
          updatedBy: ACTOR,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: resources.id });
      for (const slug of n.counties) await tx.insert(resourceCounties).values({ resourceId: row.id, countyId: cs.find((c) => c.slug === slug)!.id });
      for (const slug of n.categories) await tx.insert(resourceCategories).values({ resourceId: row.id, categoryId: cats.find((c) => c.slug === slug)!.id });
      for (const [position, name] of n.tags.entries()) {
        let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
        if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
        await tx.insert(resourceTags).values({ resourceId: row.id, tagId: tag.id, position });
      }
      if (n.ein && disc.some((d) => d.ein === n.ein)) {
        await tx.update(discoveries).set({ status: 'listed', resourceId: row.id, reviewedAt: now, reviewedBy: ACTOR }).where(eq(discoveries.ein, n.ein));
      }
      console.log(`added #${row.id} ${n.name}`);
    }
  });
  console.log('\nDone.');
  client.close();
}
