/**
 * Copy for county + category pages (/ca-placer-county/food). A page is published (indexed, in the
 * sitemap, linked from its county hub) only when it has an entry here with `published: true`.
 * Every fact in this copy comes from a listing in the database; edit both together.
 * Food pages rewritten Dec 5, 2026 from the live listings (Melissa approved building these pages).
 */
export interface KnowItem {
  /** Bold lead-in, e.g. "Got an eviction notice?" */
  lead: string;
  text: string;
}

export interface CountyCategoryContent {
  published: boolean;
  /** Browser tab and Google title, before " · CARES Connects". */
  title: string;
  headline: string;
  /** The answer under the headline, one string per paragraph. */
  answer: string[];
  whatToKnow: KnowItem[];
}

const CONTENT: Record<string, CountyCategoryContent> = {
  'sacramento/shelter-and-housing': {
    // Facts re-checked against the live listings Dec 5, 2026.
    published: true,
    title: 'Emergency shelter and housing help in Sacramento County',
    headline: 'Emergency shelter and housing help in Sacramento County',
    answer: [
      'Sacramento Steps Forward runs the Coordinated Access System, the countywide front door to shelter, housing navigation and homelessness prevention. The Salvation Army’s Center of Hope and First Step Communities run large shelters for adults. Family Promise of Sacramento and Next Move shelter families with children.',
    ],
    whatToKnow: [
      {
        lead: 'Start with the Coordinated Access System.',
        text: 'Sacramento Steps Forward refers people countywide to shelter, housing navigation, prevention help and permanent supportive housing.',
      },
      {
        lead: 'Families with children',
        text: 'can turn to Family Promise of Sacramento, which runs a 24/7 shelter program with a day center, or Next Move, which has 20 private units for families.',
      },
      {
        lead: 'Got an eviction notice?',
        text: 'Legal Services of Northern California defends low-income tenants for free, including help answering a 3-day notice.',
      },
      {
        lead: 'Section 8 waitlists:',
        text: 'the Sacramento Housing and Redevelopment Agency manages Housing Choice Vouchers and 12 waitlists at sacwaitlist.com. Applying online is free.',
      },
      {
        lead: 'Young adults and survivors:',
        text: 'Wind Youth Services runs a drop-in center for ages 18 to 24 at 815 S Street. WEAVE runs a confidential safehouse and a 24/7 support line for survivors of domestic violence, sexual assault and trafficking.',
      },
    ],
  },
  'sacramento/financial-aid': {
    // Facts re-checked against the live listings Dec 8, 2026. Tax income limits left out on purpose:
    // they change every filing season (listings carry the current figures).
    published: true,
    title: 'Help paying rent, utilities and bills in Sacramento County',
    headline: 'Help paying rent, utilities and bills in Sacramento County',
    answer: [
      'The Sacramento County Department of Human Assistance handles cash aid, CalFresh and Medi-Cal, and you can apply online through BenefitsCal. For electric bills, SMUD’s Energy Assistance Program Rate lowers your monthly bill if your household qualifies.',
    ],
    whatToKnow: [
      {
        lead: 'Rent help is limited and usually one-time.',
        text: 'St. Vincent de Paul parish conferences typically ask for an eviction or 3-day notice. The Salvation Army’s rent help depends on available funding.',
      },
      {
        lead: 'Got a SMUD shut-off notice (the grey envelope)?',
        text: 'The Salvation Army pays up to $200 a year toward an unpaid SMUD balance through EnergyHELP.',
      },
      {
        lead: 'HEAP pays once a year toward energy bills.',
        text: 'Community Resource Project gives income-eligible households one credit, typically $300 to $600, every 12 months. It covers PG&E and SMUD customers and homes heated with wood, propane or oil.',
      },
      {
        lead: 'File taxes for free.',
        text: 'United Way California Capital Region runs free tax preparation sites for households with low and moderate incomes, and its MyFreeTaxes site lets you file online for free. AARP Foundation Tax-Aide runs from early February to mid-April.',
      },
      {
        lead: 'Free help with debt and credit:',
        text: 'Money Management International counsels by phone and online 24/7, and Operation HOPE offers free one-on-one coaching.',
      },
    ],
  },
  'sacramento/food': {
    // Refreshed Dec 8, 2026 after 8 food listings were added (Dec 7 weekly run).
    published: true,
    title: 'Free food, meals and food pantries in Sacramento County',
    headline: 'Free food, meals and food pantries in Sacramento County',
    answer: [
      'Sacramento Food Bank & Family Services gives out free food at more than 200 neighborhood distribution sites across the county and helps people apply for CalFresh. Neighborhood pantries such as River City Food Bank in Midtown and South Sacramento Interfaith Partnership give out free groceries during the week. Loaves & Fishes serves a free noon meal 364 days a year at 1351 North C Street.',
    ],
    whatToKnow: [
      {
        lead: 'Free groceries in Sacramento:',
        text: 'River City Food Bank, 1800 28th Street, is open Tuesday and Thursday from 10:30 am to 1:30 pm, with a second site in Arden-Arcade. South Sacramento Interfaith Partnership, 5625 24th Street, serves anyone who comes, weekdays from 9 to 11:30 am. Common Ground Covenant Church’s Common Table gives out groceries every Saturday from 8 to 11:30 am.',
      },
      {
        lead: 'Outside the city:',
        text: 'Twin Lakes Food Bank in Folsom is open Tuesday to Thursday from 9 am to 12:30 pm. In Carmichael, Carmichael Presbyterian Church’s food closet needs only a photo ID. In Galt, South County Services gives emergency food once a month, and Sunshine Food Pantry is open the 2nd and 4th Thursday from 8 to 11 am.',
      },
      {
        lead: 'Hot meals:',
        text: 'Loaves & Fishes serves lunch every day but one each year. Wellspring Women’s Center serves breakfast and lunch on weekdays for women and children. Union Gospel Mission serves dinner to men staying at its overnight shelter.',
      },
      {
        lead: 'Seniors and young adults:',
        text: 'Meals on Wheels Sacramento County delivers to homebound seniors 60 and older. Wind Youth Services serves breakfast and lunch to young adults 18 to 24 at its drop-in center, 815 S Street.',
      },
      {
        lead: 'CalFresh puts monthly food money on an EBT card.',
        text: 'Apply online through BenefitsCal or call Sacramento County at 1-800-560-0976. Sacramento Food Bank & Family Services can help you apply.',
      },
    ],
  },
  'sacramento/legal': {
    // Drafted Nov 30; re-check every fact against the live listings before publishing (Dec 5).
    published: false,
    title: 'Free legal aid and legal help in Sacramento County',
    headline: 'Free legal aid and legal help in Sacramento County',
    answer: [
      'Legal Services of Northern California gives free civil legal help to low-income Sacramento County residents, including eviction defense, public benefits appeals and Medi-Cal problems. The Sacramento Superior Court’s Self-Help Center helps people without a lawyer with divorce, custody, support and restraining order forms.',
    ],
    whatToKnow: [
      {
        lead: 'Age 60 or older?',
        text: 'Legal Services of Northern California’s Senior Legal Hotline gives free advice by phone on almost any civil issue. Grandparent caregivers 55 and older qualify too.',
      },
      {
        lead: 'Clearing a criminal record:',
        text: 'the Sacramento County Public Defender runs a free record relief (expungement) program, and Capital Pro Bono’s volunteer attorneys handle misdemeanor expungements.',
      },
      {
        lead: 'Sued over a debt?',
        text: 'The Public Law Library’s Civil Self Help center helps with debt collection lawsuits and wage garnishment exemptions. Capital Pro Bono runs a Debt Clinic.',
      },
      {
        lead: 'Survivors of domestic violence, sexual assault or trafficking:',
        text: 'WEAVE Legal gives free help with restraining orders and related family law cases.',
      },
      {
        lead: 'Disability rights:',
        text: 'Disability Rights California gives free legal advice and advocacy on discrimination, special education, housing and services.',
      },
    ],
  },
  'sacramento/substance-abuse-and-recovery': {
    // Drafted Nov 30; re-check every fact against the live listings before publishing (Dec 5).
    published: false,
    title: 'Drug and alcohol treatment, detox and recovery in Sacramento County',
    headline: 'Drug and alcohol treatment, detox and recovery in Sacramento County',
    answer: [
      'Sacramento County Behavioral Health Services is the front door to publicly funded treatment for adults 18 and older. It screens you by phone, then refers you to outpatient care, medication assisted treatment, detox or residential treatment. WellSpace Health runs medically managed detox at 1550 Juliesse Avenue in Sacramento.',
    ],
    whatToKnow: [
      {
        lead: 'Medication for opioid and alcohol use:',
        text: 'WellSpace Health offers buprenorphine and naltrexone alongside counseling.',
      },
      {
        lead: 'No-cost residential recovery:',
        text: 'Powerhouse Ministries runs faith-based programs for men in Folsom and for women with or without children. Sacramento Recovery House runs 30, 60 and 90 day live-in programs for men and a separate program for women.',
      },
      {
        lead: 'Pregnant or parenting women:',
        text: 'Volunteers of America’s Options for Recovery lets children under 5 stay with their mothers during about 90 days of treatment.',
      },
      {
        lead: 'Free meetings every day:',
        text: 'call the AA hotline at (916) 454-1100, or call or text your ZIP code to the NA helpline at (877) 623-6363. SMART Recovery runs secular meetings in person and online.',
      },
      {
        lead: 'Overdose prevention:',
        text: 'Harm Reduction Services and SANE give out free naloxone (Narcan) and sterile supplies.',
      },
    ],
  },
  'placer/food': {
    published: true,
    title: 'Food pantries and free meals in Roseville, Lincoln, Auburn and Placer County',
    headline: 'Food pantries and free meals in Placer County',
    answer: [
      'Feeding the Foothills, the food bank for Placer County, supplies a network of local food pantries and meal programs and runs free monthly PantryToGo drive-thru distributions. In Roseville, St. Vincent de Paul runs a food locker and a free dining room. In Auburn, the Auburn Interfaith Food Closet gives free groceries to Central Placer residents once every 30 days.',
    ],
    whatToKnow: [
      {
        lead: 'Free meals, no ID needed:',
        text: 'the St. Vincent Dining Room at 105 Bonita Street in Roseville serves Tuesday to Thursday from noon to 1:30 pm and Saturday and Sunday from 2:30 to 4 pm.',
      },
      {
        lead: 'Lincoln and Sheridan:',
        text: 'The Salt Mine at 590 Lincoln Boulevard gives out pantry boxes and fresh food Tuesday to Friday from 9 am to noon and Saturday from noon to 1 pm. Bring proof that you live in Lincoln or Sheridan.',
      },
      {
        lead: 'Seniors 60 and older:',
        text: 'Seniors First delivers Meals on Wheels three times a week to homebound seniors and runs Senior Cafe lunch sites. In Roseville and Rocklin, St. Vincent de Paul’s BAGS program delivers groceries to homebound seniors and adults with disabilities.',
      },
      {
        lead: 'Church and community pantries',
        text: 'across the county get food from Feeding the Foothills. Days and hours change, so call ahead before you go.',
      },
      {
        lead: 'CalFresh puts monthly food money on an EBT card.',
        text: 'Apply online through BenefitsCal or call Placer County at (888) 385-5160. Feeding the Foothills can help you apply.',
      },
    ],
  },
  'placer/shelter-and-housing': {
    // Facts re-checked against the live listings Dec 5, 2026.
    published: true,
    title: 'Emergency shelter and housing help in Roseville, Auburn and Placer County',
    headline: 'Emergency shelter and housing help in Placer County',
    answer: [
      'If you’re facing homelessness in Placer County, call the county’s Homeless Resource Helpline at (833) 375-2237. It’s the first step into Coordinated Entry, which places people in shelter and housing countywide. The Gathering Inn runs the county’s three main emergency shelters, in Roseville and Auburn.',
    ],
    whatToKnow: [
      {
        lead: 'Shelters:',
        text: 'the South Placer Emergency Shelter in Roseville has about 60 beds a night for adults and families. The Mid Placer Emergency Shelter in Auburn has 100 beds for adults 18 and older and is staffed 24/7.',
      },
      {
        lead: 'Families with children:',
        text: 'Roseville Home Start has five on-site units for families of 2 to 7 people. Acres of Hope in Applegate houses women with children for up to two years.',
      },
      {
        lead: 'Section 8:',
        text: 'the Roseville Housing Authority covers Roseville and Rocklin, and the Placer County Housing Authority covers the rest of the county. The county takes pre-applications online only while its waitlist is open.',
      },
      {
        lead: 'Behind on rent?',
        text: 'St. Vincent de Paul in Roseville and Auburn and the Salvation Army in Auburn help with rent and utility bills when funding allows. Call first to ask what they need from you.',
      },
      {
        lead: 'Survivors of domestic violence, sexual assault or trafficking:',
        text: 'Stand Up Placer runs a confidential, pet-friendly safe house. Its helpline, (800) 575-5352, answers 24/7.',
      },
    ],
  },
  'placer/financial-aid': {
    // Facts re-checked against the live listings Dec 8, 2026. Tax income limits left out on purpose:
    // they change every filing season (listings carry the current figures).
    published: true,
    title: 'Help paying rent, utilities and bills in Placer County',
    headline: 'Help paying rent, utilities and bills in Placer County',
    answer: [
      'Placer County Health and Human Services handles cash aid, CalFresh and Medi-Cal. Apply online through BenefitsCal, by mail, or in person at 11434 B Avenue in Auburn. For energy bills, Project GO pays $350 to $1,000 once a year toward gas, electric, propane or firewood, depending on your income and energy costs.',
    ],
    whatToKnow: [
      {
        lead: 'Applying to Project GO:',
        text: 'call (888) 524-5705 and press 1 for Placer County. Staff return calls within 24 to 48 hours. If the mailbox is full, try again after 9 am the next day. Have your income documents and utility bills ready.',
      },
      {
        lead: 'Emergency rent or utility help:',
        text: 'the Salvation Army in Auburn helps when funding allows. Call for an appointment and bring ID, proof of residency, and the bill or notice you need help with.',
      },
      {
        lead: 'Adults without children at home',
        text: 'can apply in person for General Relief, the county’s time-limited cash aid.',
      },
      {
        lead: 'File taxes for free.',
        text: 'AARP Foundation Tax-Aide runs from early February to mid-April, and United Way’s MyFreeTaxes site lets households with low and moderate incomes file online for free. Working Californians with low incomes may also qualify for CalEITC, a state tax credit that can come back as a refund.',
      },
      {
        lead: 'Free help with debt and credit:',
        text: 'Money Management International counsels by phone and online 24/7, and Operation HOPE offers free one-on-one coaching.',
      },
    ],
  },
};

/** The copy for one county + category page, or undefined if it has none yet. */
export function countyCategoryContent(county: string, category: string): CountyCategoryContent | undefined {
  return CONTENT[`${county}/${category}`];
}

/** Published county + category pages, for the sitemap and the hub links. */
export function publishedCountyCategories(): { county: string; category: string }[] {
  return Object.entries(CONTENT)
    .filter(([, c]) => c.published)
    .map(([key]) => {
      const [county, category] = key.split('/');
      return { county, category };
    });
}

export function isPublishedCountyCategory(county: string, category: string): boolean {
  return countyCategoryContent(county, category)?.published === true;
}
