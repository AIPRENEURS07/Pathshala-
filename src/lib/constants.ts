export const BRAND_NAME = "Pathshala";
export const BRAND_TAGLINE =
  "The accountability layer between your ambition and your daily reality.";

export const NAV_ITEMS_STUDENT = [
  { label: "Home", href: "/dashboard", icon: "House" },
  { label: "Log", href: "/log", icon: "PencilLine" },
  { label: "Tests", href: "/tests", icon: "ClipboardCheck" },
  { label: "Analytics", href: "/analytics", icon: "BarChart3" },
  { label: "Doubts", href: "/doubts", icon: "MessageCircleQuestion" },
  { label: "Community", href: "/community", icon: "Users" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;

export const NAV_ITEMS_GUARDIAN = [
  { label: "Overview", href: "/guardian", icon: "LayoutDashboard" },
  { label: "Reports", href: "/guardian/reports", icon: "FileText" },
  { label: "Tests", href: "/guardian/tests", icon: "ClipboardCheck" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;

export const MOBILE_TABS_STUDENT = [
  { label: "Home", href: "/dashboard", icon: "House" },
  { label: "Log", href: "/log", icon: "PencilLine" },
  { label: "Tests", href: "/tests", icon: "ClipboardCheck" },
  { label: "Analytics", href: "/analytics", icon: "BarChart3" },
  { label: "More", href: "#more", icon: "Menu" },
] as const;

export const MOBILE_TABS_GUARDIAN = [
  { label: "Overview", href: "/guardian", icon: "LayoutDashboard" },
  { label: "Reports", href: "/guardian/reports", icon: "FileText" },
  { label: "Tests", href: "/guardian/tests", icon: "ClipboardCheck" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;

export const EXAM_TYPES = [
  { value: "jee", label: "JEE (Engineering)", icon: "Calculator" },
  { value: "neet", label: "NEET (Medical)", icon: "Stethoscope" },
  { value: "upsc", label: "UPSC (Civil Services)", icon: "Landmark" },
  { value: "boards", label: "Board Exams", icon: "School" },
  { value: "nda", label: "NDA (Defence)", icon: "Shield" },
  { value: "other", label: "Other", icon: "PlusCircle" },
] as const;

export const MOODS = [
  { value: 1, label: "Rough day", color: "#EF4444" },
  { value: 2, label: "Meh", color: "#EAB308" },
  { value: 3, label: "Okay", color: "#4B7A9E" },
  { value: 4, label: "Good", color: "#0369A1" },
  { value: 5, label: "Crushing it", color: "#22C55E" },
] as const;

export const SUBJECT_DEFAULTS = {
  jee: [
    { name: "Physics", color: "#0369A1", target_hours_daily: 3 },
    { name: "Chemistry", color: "#0891B2", target_hours_daily: 3 },
    { name: "Mathematics", color: "#0E7490", target_hours_daily: 2 },
  ],
  neet: [
    { name: "Physics", color: "#0369A1", target_hours_daily: 2.5 },
    { name: "Chemistry", color: "#0891B2", target_hours_daily: 2.5 },
    { name: "Biology", color: "#059669", target_hours_daily: 3 },
  ],
  upsc: [
    { name: "General Studies", color: "#0369A1", target_hours_daily: 3 },
    { name: "CSAT", color: "#0891B2", target_hours_daily: 2 },
    { name: "Optional", color: "#0E7490", target_hours_daily: 3 },
  ],
  boards: [
    { name: "Subject 1", color: "#0369A1", target_hours_daily: 2 },
    { name: "Subject 2", color: "#0891B2", target_hours_daily: 2 },
    { name: "Subject 3", color: "#0E7490", target_hours_daily: 2 },
  ],
  nda: [
    { name: "Mathematics", color: "#0369A1", target_hours_daily: 3 },
    { name: "General Ability", color: "#0891B2", target_hours_daily: 3 },
    { name: "Physical Training", color: "#0E7490", target_hours_daily: 2 },
  ],
  other: [
    { name: "Subject 1", color: "#0369A1", target_hours_daily: 3 },
    { name: "Subject 2", color: "#0891B2", target_hours_daily: 3 },
    { name: "Subject 3", color: "#0E7490", target_hours_daily: 2 },
  ],
} as const;
