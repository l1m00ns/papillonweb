export type ProviderId = "pronote" | "ecoledirecte" | "skolengo" | "demo";

export type AccentId = "green" | "blue" | "violet" | "rose" | "amber";

export type ThemeMode = "light" | "dark" | "system";

export type SchoolLevel = "middle-school" | "high-school" | "university";

export interface AccountInfo {
  provider: ProviderId;
  providerLabel: string;
  firstName: string;
  lastName: string;
  schoolName: string;
  className: string;
  level?: SchoolLevel;
}

export interface Grade {
  id: string;
  subjectId: string;
  subjectName: string;
  description: string;
  /** ISO date */
  date: string | null;
  score: number | null;
  outOf: number;
  coefficient: number;
  classAverage?: number | null;
  min?: number | null;
  max?: number | null;
  status?: string;
  isBonus?: boolean;
  isOptional?: boolean;
}

export interface Subject {
  id: string;
  name: string;
  average: number | null;
  classAverage: number | null;
  outOf: number;
  coefficient?: number;
  grades: Grade[];
}

export interface Period {
  id: string;
  name: string;
  /** ISO date */
  start: string;
  /** ISO date */
  end: string;
  average: number | null;
  classAverage: number | null;
  subjects: Subject[];
}

export type CourseStatus =
  | "canceled"
  | "edited"
  | "evaluated"
  | "online"
  | "modified";

export interface Course {
  id: string;
  subject: string;
  teacher?: string;
  room?: string;
  /** ISO date-time */
  from: string;
  /** ISO date-time */
  to: string;
  status?: CourseStatus;
  group?: string;
  notes?: string;
  color?: string;
}

export interface HomeworkAttachment {
  name: string;
  url?: string;
}

export interface Homework {
  id: string;
  subject: string;
  description: string;
  /** ISO date-time */
  dueDate: string;
  done: boolean;
  isEvaluation?: boolean;
  returnFormat?: "paper" | "online";
  attachments?: HomeworkAttachment[];
  color?: string;
}

export interface NewsItem {
  id: string;
  title: string;
  category: string;
  author: string;
  /** ISO date-time */
  date: string;
  content: string;
  excerpt: string;
  read?: boolean;
  pinned?: boolean;
}

export interface AttendanceSummary {
  absences: number;
  delays: number;
  justified: number;
  observations: number;
}

export interface SchoolData {
  provider: ProviderId;
  account: AccountInfo;
  periods: Period[];
  currentPeriodId: string | null;
  /** ISO date (yyyy-MM-dd) of the Monday of the current week */
  weekStart: string;
  timetable: Course[];
  homework: Homework[];
  news: NewsItem[];
  attendance?: AttendanceSummary;
  fetchedAt: string;
  demo?: boolean;
}

export interface WeekData {
  weekStart: string;
  timetable: Course[];
  homework: Homework[];
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

export type ChallengeType =
  | "pronote_pin"
  | "pronote_notification"
  | "ecoledirecte_2fa";

export interface AuthChallenge {
  challengeId: string;
  type: ChallengeType;
  question?: string;
  propositions?: string[];
  hint?: string;
}

export interface PronoteSchool {
  name: string;
  url: string;
  distance?: number;
  postalCode?: number;
}

export interface SkolengoSchool {
  id: string;
  name: string;
  emsCode: string;
  oidcWellKnown: string;
  location: {
    city: string;
    zipCode?: string;
    country?: string;
    addressLine?: string;
  };
  homepage?: string;
}

export interface StoredAccount {
  provider: Exclude<ProviderId, "demo">;
  providerLabel: string;
  firstName: string;
  lastName: string;
  schoolName: string;
  className: string;
}

export interface VieScolaireItem {
  id: string;
  kind: "absence" | "delay" | "observation" | "punishment" | "precaution";
  title: string;
  detail?: string;
  date: string;
  endDate?: string;
  justified?: boolean;
  durationMinutes?: number;
  subject?: string;
  by?: string;
  positive?: boolean;
}

export interface VieScolaireData {
  items: VieScolaireItem[];
  counts: {
    absences: number;
    delays: number;
    observations: number;
    punishments: number;
    precautions: number;
    unjustified: number;
  };
  periodName?: string;
}

export interface DiscussionFile {
  name: string;
  url?: string;
}

export interface DiscussionSummary {
  id: string;
  subject: string;
  preview: string;
  date: string;
  unread: number;
  messages: number;
  closed: boolean;
  creator?: string;
}

export interface DiscussionMessageItem {
  id: string;
  author: string;
  content: string;
  date: string;
  isMe: boolean;
  files: DiscussionFile[];
}

export interface DiscussionDetail extends Omit<DiscussionSummary, "messages"> {
  messages: DiscussionMessageItem[];
  canReply: boolean;
}

export interface ResourceFile {
  name: string;
  url?: string;
}

export interface ResourceContentItem {
  id: string;
  title: string;
  description: string;
  category: string;
  files: ResourceFile[];
}

export interface ResourceItem {
  id: string;
  subject: string;
  teacher?: string;
  from: string;
  to: string;
  haveAssignment?: boolean;
  assignmentDeadline?: string;
  contents: ResourceContentItem[];
}

export interface LockerAssignment {
  id: string;
  subject: string;
  description: string;
  dueDate: string;
  canUpload: boolean;
  uploadedName?: string;
  attachments: ResourceFile[];
}

