export type SpaceSlug =
  | "tambayan"
  | "confessions"
  | "ask-advice"
  | "originals"
  | "r4r";

export type TrustTier = 0 | 1; // 0 = newcomer, 1 = established
export type StaffRole = "user" | "moderator" | "admin";
export type ThreadStatus = "published" | "quarantined" | "removed";
export type FeedSort = "hot" | "new";
export type CommentSort = "best" | "newest" | "op";

export interface SpaceDefinition {
  slug: SpaceSlug;
  name: string;
  tagline: string;
  description: string;
  minReadTier: TrustTier;
  minPostTier: TrustTier;
  allowAnonymous: boolean;
  isNsfwDefault: boolean;
  flairs: readonly string[];
  rules: readonly string[];
}

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  trustTier: TrustTier;
  role: StaffRole;
  isVerifiedCreator: boolean;
  activeDaysCount: number;
  netUpvotesCount: number;
  meaningfulPostsCount: number;
  stealthDefault: boolean;
  lastActiveDate: string; // YYYY-MM-DD
  createdAt: number; // epoch ms
}

export interface Thread {
  id: string;
  spaceSlug: SpaceSlug;
  authorId: string | null; // null when posted as Throwaway Alias in confessions
  authorHandle: string;
  authorTier: TrustTier;
  authorVerified: boolean;
  isAnonymous: boolean;
  title: string;
  bodyMarkdown: string;
  contentWarning: string | null;
  flair: string;
  tags: string[];
  isPinned: boolean;
  isLocked: boolean;
  status: ThreadStatus;
  upvotesCount: number;
  commentsCount: number;
  bookmarksCount: number;
  hotScore: number;
  createdAt: number; // epoch ms
  updatedAt: number; // epoch ms
}

export interface Comment {
  id: string;
  threadId: string;
  authorId: string | null;
  authorHandle: string;
  authorTier: TrustTier;
  authorVerified: boolean;
  isAnonymous: boolean;
  parentId: string | null;
  rootId: string | null;
  depth: 0 | 1 | 2;
  bodyMarkdown: string;
  upvotesCount: number;
  repliesCount: number;
  isOpReply: boolean;
  status: ThreadStatus;
  createdAt: number;
}

export interface WardBookmark {
  threadId: string;
  threadTitle: string;
  spaceSlug: SpaceSlug;
  flair: string;
  notifyOnOpPost: boolean;
  savedAt: number;
}

export type ReportCategory =
  | "ncii"
  | "underage"
  | "doxxing"
  | "scam"
  | "spam"
  | "harassment"
  | "dmca";

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType: "thread" | "comment" | "user";
  targetId: string;
  targetPreview: string;
  category: ReportCategory;
  severity: 1 | 2 | 3 | 4;
  notes: string;
  status: "open" | "actioned" | "dismissed";
  createdAt: number;
}

export interface TakedownSubmission {
  caseCode: string;
  claimType: "ncii" | "csam" | "doxxing" | "dmca";
  targetUrl: string;
  claimantContact: string;
  notes: string;
  status: "open" | "in_review" | "purged";
  createdAt: number;
}

export interface ModAuditEntry {
  id: string;
  actorId: string;
  actorHandle: string;
  action: string;
  targetType: "thread" | "comment" | "report" | "user";
  targetId: string;
  reasonCode: string;
  createdAt: number;
}

export type DomainErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "NETWORK_ERROR"
  | "PERMISSION_DENIED"
  | "UNKNOWN";

export interface DomainError {
  code: DomainErrorCode;
  message: string;
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: DomainError };

export function ok<T>(data: T): Result<T> {
  return { ok: true, data };
}

export function err<T = never>(
  code: DomainErrorCode,
  message: string
): Result<T> {
  return { ok: false, error: { code, message } };
}
