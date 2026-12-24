import type { ReportCategory, SpaceDefinition, SpaceSlug } from "./types";

/**
 * 5 Flat High-Density Launch Spaces (planning/v2.0/01-product-vision-and-strategy.md)
 */
export const SPACES: readonly SpaceDefinition[] = [
  {
    slug: "tambayan",
    name: "Tambayan",
    tagline: "Casual mature banter, daily check-ins, hot takes & meta",
    description:
      "Ang main lounge ng KalatPH. Casual adult chika, late-night check-ins, hot takes, and pinned community updates.",
    minReadTier: 0,
    minPostTier: 0,
    allowAnonymous: false,
    isNsfwDefault: false,
    flairs: ["Chika", "Usap", "Hot Take", "Meta"],
    rules: [
      "Keep replies meaningful—tap Wards or Upvote instead of commenting 'ty ts' or 'wards'.",
      "Zero doxxing, real phone numbers, or non-consensual links.",
      "Tag sensitive topics with a Content Warning (CW).",
    ],
  },
  {
    slug: "confessions",
    name: "Confessions",
    tagline: "Candid late-night stories, vents & Throwaway Alias threads",
    description:
      "Honest 18+ confessions, storytimes, and vents. Toggle 'Throwaway Alias' to hide your main handle completely.",
    minReadTier: 0,
    minPostTier: 0,
    allowAnonymous: true,
    isNsfwDefault: true,
    flairs: ["Confession", "Storytime", "Vent", "Throwaway"],
    rules: [
      "100% consensual adult stories only—zero minor-related content.",
      "Do not include real names, workplaces, phone numbers, or social profiles.",
      "Respect throwaway privacy; no witch-hunting.",
    ],
  },
  {
    slug: "ask-advice",
    name: "Ask & Advice",
    tagline: "No-judgment sex-ed, relationships, health & honest reviews",
    description:
      "Honest adult Q&A, relationship advice, sexual health discussions, and unfiltered PH wellness/venue reviews.",
    minReadTier: 0,
    minPostTier: 0,
    allowAnonymous: false,
    isNsfwDefault: false,
    flairs: ["Advice", "Relationships", "Health/Sex-Ed", "Review"],
    rules: [
      "Give respectful, practical, judgment-free advice.",
      "Medical discussions do not replace licensed doctors.",
      "Disclose any affiliation when posting venue or product reviews.",
    ],
  },
  {
    slug: "originals",
    name: "Originals",
    tagline: "Original Taglish erotica, digital art & verified showcases",
    description:
      "Home for original Filipino writers, artists, and Verified Creators. Real-person explicit media requires Verified KYC.",
    minReadTier: 0,
    minPostTier: 1,
    allowAnonymous: false,
    isNsfwDefault: true,
    flairs: ["Erotica", "Art", "Verified Showcase", "Series"],
    rules: [
      "Original consensual work only—strict zero tolerance for stolen leaks (RA 9995).",
      "Established+ may post original text/art; real-person explicit media is strictly Verified Creator only.",
      "Use [Series] flair for multi-chapter works so readers can Ward for OP updates.",
    ],
  },
  {
    slug: "r4r",
    name: "R4R & Meetups",
    tagline: "Consensual adult connections & regional PH roll-calls",
    description:
      "Established-only space for consenting adults across NCR, Cebu, Davao, Luzon, and Online. Strict anti-scam rules.",
    minReadTier: 1,
    minPostTier: 1,
    allowAnonymous: false,
    isNsfwDefault: true,
    flairs: ["NCR", "Cebu/Visayas", "Davao/Mindanao", "Luzon", "Online"],
    rules: [
      "Established rank required to read and post (keeps scammers & bots out).",
      "No solicitation, paid escort ads, or off-site crypto/GCash traps.",
      "Always meet safely and respect explicit boundaries.",
    ],
  },
] as const;

export const SPACE_MAP: Readonly<Record<SpaceSlug, SpaceDefinition>> =
  Object.fromEntries(SPACES.map((s) => [s.slug, s])) as Record<
    SpaceSlug,
    SpaceDefinition
  >;

export const ESTABLISHED_GATES = {
  minAccountAgeDays: 7,
  minActiveDays: 5,
  minNetUpvotes: 15,
  minMeaningfulPosts: 3,
} as const;

/**
 * Low-Effort Spam Guard patterns (kills legacy XenForo "ty ts / wards / bm" noise)
 */
const SPAM_REPLY_TOKENS = new Set([
  "ty",
  "ty ts",
  "ty po",
  "ty po ts",
  "ty ts po",
  "tyts",
  "ts",
  "wards",
  "ward",
  "pawards",
  "pa-wards",
  "pa wards",
  "pa wards po",
  "pa-wards po",
  "bm",
  "pabm",
  "pa-bm",
  "pa bm",
  "pa bm po",
  "pa-bm po",
  "up",
  "up ko lang",
  "up ko lang po",
  "pasilip",
  "pa silip",
  "silip",
  "patambay",
  "pa tambay",
  "salamat",
  "salamat ts",
  "salamat po",
  "salamat po ts",
  "thanks",
  "thanks ts",
  "thx",
  "tnx",
  "ff",
  "ff po",
  "follow",
  "following",
  "dot",
  ".",
  "..",
  "...",
  "saved",
  "bookmarked",
]);

const PUNCTUATION_ONLY_RE = /^[.!?,~_-]+$/;
const SHORT_SPAM_PREFIX_RE = /^(?:ty|ts|bm|up|ward|silip|thx|tnx|ff)\b/;
const TAGLISH_FILLER_RE =
  /^(?:(?:pa[\s-]?|maraming\s+)?(?:wards?|warding|bm|up|bump|ff|follow(?:ing)?|silip|tambay|ty(?:vm|ts)?|thx|tnx|thanks?|thank\s+you|salamat|ts|saved?|bookmarked?))(?:\s+(?:po|ko|lang|muna|ts|op|lods|lodz|boss|bos|sir|maam|master|idolo?|dito|here|din|rin|na|ty|thx|tnx|thanks|salamat|wards?|bm|up|ff)){0,4}$/;

export function isLowEffortSpamReply(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (PUNCTUATION_ONLY_RE.test(trimmed)) return true;

  const normalized = trimmed
    .toLowerCase()
    .replace(/[!?.~,]+$/g, "")
    .replace(/[,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return false;
  if (SPAM_REPLY_TOKENS.has(normalized)) return true;
  if (TAGLISH_FILLER_RE.test(normalized)) return true;
  if (normalized.length < 10 && SHORT_SPAM_PREFIX_RE.test(normalized)) {
    return true;
  }
  return false;
}

/**
 * Anti-Doxxing soft detector for PH mobile numbers & direct FB profile links
 */
export function detectDoxxingWarning(text: string): string | null {
  if (/(?:\+63|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/.test(text)) {
    return "Detected a possible Philippine mobile number. Please remove personal contact numbers to prevent doxxing.";
  }
  if (/facebook\.com\/(?!share|groups)[a-zA-Z0-9.]{4,}/i.test(text)) {
    return "Detected a personal Facebook profile link. Sharing personal social profiles is prohibited to protect member privacy.";
  }
  return null;
}

export const REPORT_CATEGORIES: readonly {
  id: ReportCategory;
  label: string;
  description: string;
  severity: 1 | 2 | 3 | 4;
}[] = [
  {
    id: "ncii",
    label: "Non-Consensual Content / Leak (RA 9995)",
    description: "Intimate media or personal leak shared without consent.",
    severity: 1,
  },
  {
    id: "underage",
    label: "Suspected Underage / Minor Safety (RA 11930)",
    description: "Any depiction or involvement of minors. Zero tolerance.",
    severity: 1,
  },
  {
    id: "doxxing",
    label: "Doxxing / Personal Info Exposure",
    description: "Real name, phone number, address, workplace, or private socials.",
    severity: 1,
  },
  {
    id: "scam",
    label: "Scam, Phishing, or Impersonation",
    description: "Fake creator, GCash/crypto trap, or malicious off-site link.",
    severity: 2,
  },
  {
    id: "harassment",
    label: "Harassment, Threats, or Hate",
    description: "Targeted abuse, threats, or coercion.",
    severity: 2,
  },
  {
    id: "dmca",
    label: "Copyright / Uncredited Repost",
    description: "Original story or art reposted without creator permission.",
    severity: 3,
  },
  {
    id: "spam",
    label: "Low-Effort Spam / Off-Topic",
    description: "'ty ts / wards' spam, bot flood, or wrong Space.",
    severity: 4,
  },
];

export const WEEKLY_RITUALS = [
  { day: "Lunes", space: "ask-advice" as SpaceSlug, title: "#NoJudgmentQ&A" },
  { day: "Miyerkules", space: "confessions" as SpaceSlug, title: "Midweek Kalat Confessions" },
  { day: "Biyernes", space: "tambayan" as SpaceSlug, title: "Friday Tambay Roll-Call" },
  { day: "Linggo", space: "originals" as SpaceSlug, title: "Sunday Creator Spotlight" },
] as const;
