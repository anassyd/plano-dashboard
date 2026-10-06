import { addDays, format, subDays } from "date-fns";
import type { Activity, Comment, Label, Member, Project, Task, TaskStatus, Priority, Recurrence } from "@/lib/types";

const d = (offset: number) => format(addDays(new Date(), offset), "yyyy-MM-dd");
const iso = (daysAgo: number, hour = 10) => {
  const t = subDays(new Date(), daysAgo);
  t.setHours(hour, 0, 0, 0);
  return t.toISOString();
};

/** Password for every demo account. */
export const DEMO_PASSWORD = "plano123";

/** Members who are admins in the demo data. Everyone else is an employee. */
export const SEED_ADMINS = ["m1", "m6"];

const members: Member[] = ([
  { id: "m1", name: "Anas Elsayed", email: "anas@plano.dev", role: "Frontend Lead", color: "#0F766E" },
  { id: "m2", name: "Mona Adel", email: "mona@plano.dev", role: "Product Designer", color: "#BE185D" },
  { id: "m3", name: "Omar Khaled", email: "omar@plano.dev", role: "Backend Engineer", color: "#2563EB" },
  { id: "m4", name: "Sara Mahmoud", email: "sara@plano.dev", role: "QA Engineer", color: "#7C3AED" },
  { id: "m5", name: "Youssef Ali", email: "youssef@plano.dev", role: "Frontend Engineer", color: "#C2410C" },
  { id: "m6", name: "Nour Hassan", email: "nour@plano.dev", role: "Project Manager", color: "#15803D" },
  { id: "m7", name: "Karim Fathy", email: "karim@plano.dev", role: "DevOps Engineer", color: "#0369A1" },
] as Omit<Member, "access">[]).map((m): Member => ({ ...m, access: SEED_ADMINS.includes(m.id) ? "admin" : "employee" }));

const projects: Project[] = [
  { id: "p1", name: "Souq storefront v2", description: "Redesign the storefront with faster search, a new checkout and wishlist sync.", color: "#0F766E", status: "active", startDate: d(-40), dueDate: d(12), memberIds: ["m1", "m2", "m3", "m5"], createdAt: iso(40) },
  { id: "p2", name: "Mobile banking app", description: "Customer app for transfers, cards and bill payments on iOS and Android.", color: "#2563EB", status: "active", startDate: d(-60), dueDate: d(25), memberIds: ["m2", "m3", "m4", "m6"], createdAt: iso(60) },
  { id: "p3", name: "Internal HR portal", description: "Leave requests, payslips and onboarding checklists for employees.", color: "#7C3AED", status: "active", startDate: d(-20), dueDate: d(40), memberIds: ["m1", "m4", "m6", "m7"], createdAt: iso(20) },
  { id: "p4", name: "Marketing site refresh", description: "New landing pages, blog and pricing page with A/B testing.", color: "#C2410C", status: "planning", startDate: d(5), dueDate: d(55), memberIds: ["m2", "m5"], createdAt: iso(6) },
  { id: "p5", name: "Analytics data pipeline", description: "Move event tracking to a warehouse and build weekly KPI reports.", color: "#B45309", status: "on_hold", startDate: d(-35), dueDate: d(-3), memberIds: ["m3", "m7"], createdAt: iso(35) },
  { id: "p6", name: "Design system", description: "Shared components, tokens and docs used by every product team.", color: "#BE185D", status: "completed", startDate: d(-90), dueDate: d(-15), memberIds: ["m1", "m2", "m5"], createdAt: iso(90) },
];

type T = [projectId: string, title: string, status: TaskStatus, priority: Priority, assignee: string | null, due: number | null, doneDaysAgo?: number];

const raw: T[] = [
  ["p1", "Search suggestions dropdown", "in_progress", "high", "m1", 2],
  ["p1", "Checkout address form validation", "review", "high", "m5", 1],
  ["p1", "Wishlist sync across devices", "todo", "medium", "m3", 8],
  ["p1", "Product page image zoom", "done", "low", "m5", null, 3],
  ["p1", "Cart drawer animations", "done", "medium", "m1", null, 6],
  ["p1", "Empty states for search", "todo", "low", "m2", 10],
  ["p1", "Payment error handling", "in_progress", "urgent", "m3", 0],
  ["p1", "Accessibility audit fixes", "todo", "high", "m1", -2],
  ["p1", "Category landing pages", "done", "medium", "m2", null, 12],
  ["p1", "Performance budget in CI", "review", "medium", "m5", 4],
  ["p2", "Biometric login", "done", "high", "m3", null, 9],
  ["p2", "Card freeze and unfreeze", "in_progress", "high", "m3", 5],
  ["p2", "Transfer receipt screen", "review", "medium", "m2", 3],
  ["p2", "Bill payment providers list", "todo", "medium", "m6", 14],
  ["p2", "Push notification settings", "todo", "low", "m2", 18],
  ["p2", "Regression test plan", "in_progress", "medium", "m4", 6],
  ["p2", "Onboarding KYC flow", "done", "urgent", "m3", null, 20],
  ["p2", "Dark mode for app", "done", "low", "m2", null, 16],
  ["p2", "Fix crash on Android 12", "todo", "urgent", "m4", -1],
  ["p3", "Leave request form", "in_progress", "high", "m1", 7],
  ["p3", "Manager approval inbox", "todo", "high", "m6", 12],
  ["p3", "Payslip PDF download", "todo", "medium", "m7", 20],
  ["p3", "SSO with company accounts", "review", "urgent", "m7", 2],
  ["p3", "Onboarding checklist templates", "done", "medium", "m6", null, 4],
  ["p3", "Test cases for leave balance", "todo", "medium", "m4", 15],
  ["p3", "Employee directory search", "done", "low", "m1", null, 2],
  ["p4", "Write pricing page copy", "todo", "medium", "m2", 16],
  ["p4", "Landing page wireframes", "in_progress", "high", "m2", 9],
  ["p4", "Blog CMS integration", "todo", "low", "m5", 30],
  ["p4", "A/B testing setup", "todo", "medium", null, 35],
  ["p5", "Event schema review", "done", "medium", "m3", null, 25],
  ["p5", "Warehouse connection", "in_progress", "high", "m7", -4],
  ["p5", "Weekly KPI report", "todo", "medium", "m3", 10],
  ["p6", "Button and input tokens", "done", "medium", "m2", null, 45],
  ["p6", "Component docs site", "done", "high", "m1", null, 33],
  ["p6", "Icon set migration", "done", "low", "m5", null, 38],
  ["p6", "Theme switcher", "done", "medium", "m1", null, 28],
  ["p6", "Release v1.0", "done", "urgent", "m5", null, 15],
];

const labels: Label[] = [
  { id: "l1", name: "Bug", color: "#DC2626" },
  { id: "l2", name: "Feature", color: "#2563EB" },
  { id: "l3", name: "Design", color: "#DB2777" },
  { id: "l4", name: "Backend", color: "#7C3AED" },
  { id: "l5", name: "QA", color: "#D97706" },
];

// Sample labels, dependencies and repeats, by task title.
const LABELS_BY_TITLE: Record<string, string[]> = {
  "Search suggestions dropdown": ["l2"],
  "Checkout address form validation": ["l2", "l5"],
  "Wishlist sync across devices": ["l2", "l4"],
  "Payment error handling": ["l1", "l4"],
  "Accessibility audit fixes": ["l1"],
  "Empty states for search": ["l3"],
  "Fix crash on Android 12": ["l1"],
  "Regression test plan": ["l5"],
  "Transfer receipt screen": ["l3"],
  "Landing page wireframes": ["l3"],
  "Warehouse connection": ["l4"],
  "SSO with company accounts": ["l4"],
  "Test cases for leave balance": ["l5"],
};
const BLOCKED_BY: Record<string, string[]> = {
  "Accessibility audit fixes": ["Checkout address form validation"],
  "Weekly KPI report": ["Warehouse connection"],
  "Manager approval inbox": ["Leave request form"],
};
const RECURRENCE: Record<string, Recurrence> = { "Weekly KPI report": "weekly", "Regression test plan": "weekly" };

const tasks: Task[] = raw.map(([projectId, title, status, priority, assigneeId, due, doneAgo], i) => ({
  id: `t${i + 1}`,
  projectId,
  title,
  description: "",
  status,
  priority,
  assigneeId,
  dueDate: due === null ? null : d(due),
  order: i,
  subtasks:
    i % 3 === 0
      ? [
          { id: `s${i}-1`, title: "Design review", done: true },
          { id: `s${i}-2`, title: "Implementation", done: status === "done" || status === "review" },
          { id: `s${i}-3`, title: "Write tests", done: status === "done" },
        ]
      : [],
  labelIds: LABELS_BY_TITLE[title] ?? [],
  blockedByIds: [],
  recurrence: RECURRENCE[title] ?? "none",
  commentCount: 0,
  attachmentCount: 0,
  createdAt: iso((doneAgo ?? 0) + 7 + (i % 5)),
  completedAt: status === "done" ? iso(doneAgo ?? 1, 15) : null,
}));
for (const task of tasks) task.blockedByIds = (BLOCKED_BY[task.title] ?? []).map((title) => tasks.find((x) => x.title === title)!.id);

const taskId = (title: string) => tasks.find((x) => x.title === title)!.id;
const comments: Comment[] = [
  { id: "c1", taskId: taskId("Payment error handling"), authorId: "m1", body: "@Omar Khaled can we show the bank's error message instead of a generic one?", mentions: ["m3"], createdAt: iso(1, 11) },
  { id: "c2", taskId: taskId("Payment error handling"), authorId: "m3", body: "Yes — mapping the codes now. Should be in review today.", mentions: [], createdAt: iso(0, 9) },
  { id: "c3", taskId: taskId("Landing page wireframes"), authorId: "m6", body: "@Mona Adel looks great. Can we try a shorter hero?", mentions: ["m2"], createdAt: iso(2, 14) },
];

const activity: Activity[] = [
  { id: "a1", memberId: "m3", verb: "moved to In review", target: "Payment error handling", projectId: "p1", createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString() },
  { id: "a2", memberId: "m1", verb: "completed", target: "Employee directory search", projectId: "p3", createdAt: iso(2, 16) },
  { id: "a3", memberId: "m6", verb: "completed", target: "Onboarding checklist templates", projectId: "p3", createdAt: iso(4, 11) },
  { id: "a4", memberId: "m2", verb: "created", target: "Landing page wireframes", projectId: "p4", createdAt: iso(5, 9) },
  { id: "a5", memberId: "m5", verb: "completed", target: "Product page image zoom", projectId: "p1", createdAt: iso(3, 14) },
];

export function createSeed() {
  const passwords: Record<string, string> = Object.fromEntries(members.map((m) => [m.id, DEMO_PASSWORD]));
  return { members, passwords, projects, tasks, activity, labels, comments };
}
