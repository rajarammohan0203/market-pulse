import { Section } from "@/lib/nav";

// The Money Health Check: a few questions, a score from 0 to 100, and what to do next.
// The answers stay in this browser. Only the score is ever shared, and only by the user.

export interface Option {
  text: string;
  /** Null: the question does not fit this person, so it does not count. */
  points: number | null;
}

export interface Question {
  id: string;
  title: string;
  help: string;
  /** The points of the best answer. All questions together give 100. */
  max: number;
  options: Option[];
  /** More than one answer can be ticked. The worst one counts. The last option means "none of them". */
  isMulti?: boolean;
  /** What to do when the answer is not the best one. */
  todo: { title: string; text: string; link: { label: string; section: Section; part?: string } };
}

const PROTECT = { label: "How it works", section: "learn", part: "protect" } as const;

/** In the order in which most people should fix them. */
export const QUESTIONS: Question[] = [
  {
    id: "emergency", max: 20, title: "If your income stops today, how long can you live on your savings?",
    help: "Count money you can get within a few days: bank account, fixed deposit, liquid fund. Do not count shares or gold.",
    options: [{ text: "Less than 1 month", points: 0 }, { text: "1 to 3 months", points: 7 }, { text: "3 to 6 months", points: 14 }, { text: "6 months or more", points: 20 }],
    todo: { title: "Build emergency savings", text: "Save until you have 6 months of expenses in a bank account, fixed deposit or liquid fund. Start with 1 month.", link: { label: "See liquid funds", section: "funds", part: "liquid" } },
  },
  {
    id: "loans", max: 10, isMulti: true, title: "Which loans do you have?",
    help: "Tick all that you have.",
    options: [
      { text: "Credit card bill that I do not pay in full", points: 0 }, { text: "Loan app or pay later", points: 0 }, { text: "Personal loan or gold loan", points: 4 },
      { text: "Car or bike loan", points: 7 }, { text: "Home loan", points: 9 }, { text: "Education loan", points: 9 }, { text: "No loans", points: 10 },
    ],
    todo: { title: "Pay back your costliest loan first", text: "Pay the loan with the highest interest first. Credit cards and loan apps can cost more than 35% a year, and no safe investment earns that much.", link: { label: "Make a plan for my loans", section: "loans" } },
  },
  {
    id: "emi", max: 10, title: "How much of your take-home pay goes to EMIs and card bills?",
    help: "Add the home loan, car loan, card and other EMIs of one month. Example: ₹20,000 of EMIs from a pay of ₹50,000 is 40%.",
    options: [{ text: "More than 50%", points: 0 }, { text: "40% to 50%", points: 3 }, { text: "20% to 40%", points: 7 }, { text: "Below 20%", points: 10 }],
    todo: { title: "Bring your EMIs below 40%", text: "Above about 40% of your pay, one bad month can become a problem. Take no new loan, and finish the smallest or costliest one early.", link: { label: "See when you are free of loans", section: "loans" } },
  },
  {
    id: "health", max: 15, title: "Do you have health insurance for yourself?",
    help: "The insurance from your company usually ends when you leave the job.",
    options: [{ text: "No", points: 0 }, { text: "Only from my company", points: 7 }, { text: "My own, below ₹5 lakh", points: 10 }, { text: "My own, ₹5 lakh or more", points: 15 }],
    todo: { title: "Get your own health insurance", text: "SEBI's money check suggests at least ₹5 lakh, or half of your yearly income if that is more. It is cheaper and easier while you are healthy.", link: PROTECT },
  },
  {
    id: "term", max: 15, title: "If you die, would someone have no money to live on?",
    help: "Think of children, husband or wife, or parents who live on your income. Term insurance pays them a large amount.",
    options: [
      { text: "Yes, and I have no term insurance", points: 0 }, { text: "Yes, I have some, below 10 times my yearly income", points: 8 },
      { text: "Yes, I have 10 times my yearly income or more", points: 15 }, { text: "No one depends on my income", points: null },
    ],
    todo: { title: "Get term insurance", text: "A common rule is 10 to 15 times your yearly income, until you plan to retire. Buy simple term insurance, not a plan mixed with investment.", link: PROTECT },
  },
  {
    id: "family", max: 10, title: "Does your family have health insurance?",
    help: "Husband or wife, children, and parents if you pay for them.",
    options: [{ text: "No one", points: 0 }, { text: "Some of them", points: 5 }, { text: "All of them", points: 10 }, { text: "I do not pay for anyone else", points: null }],
    todo: { title: "Insure your family", text: "One family policy can cover husband or wife and children. For parents, a separate policy is often better.", link: PROTECT },
  },
  {
    id: "saving", max: 8, title: "How much of your income do you save or invest each month?",
    help: "Count SIP, deposits, provident fund and extra loan payments.",
    options: [{ text: "Nothing yet", points: 0 }, { text: "Below 10%", points: 2 }, { text: "10% to 20%", points: 5 }, { text: "More than 20%", points: 8 }],
    todo: { title: "Save a fixed part every month", text: "Move the money on the day your salary comes, before you spend. Start small and raise it with every salary rise.", link: { label: "See what a SIP can grow to", section: "tools" } },
  },
  {
    id: "spread", max: 7, title: "Where is your invested money?",
    help: "Kinds are, for example: shares or share funds, deposits or bonds, gold, property.",
    options: [{ text: "I have not invested yet", points: 0 }, { text: "Mostly in one share, one fund or one plot", points: 1 }, { text: "In many things, but of one kind", points: 4 }, { text: "In 3 or more kinds", points: 7 }],
    todo: { title: "Spread your money", text: "Use different kinds of investment, so that one bad year of one kind does not hurt you much.", link: { label: "Learn how", section: "learn", part: "diversify" } },
  },
  {
    id: "nominee", max: 5, title: "Could your family find and get your money without you?",
    help: "A nominee is the person who gets the money. You can add one in every bank, insurance, fund and Demat account.",
    options: [{ text: "No", points: 0 }, { text: "I added nominees only in some accounts", points: 3 }, { text: "Nominees everywhere, and my family knows where the papers are", points: 5 }],
    todo: { title: "Add nominees and tell your family", text: "Add a nominee in every account, and write one page with all accounts and policies for your family. Never write passwords on it.", link: PROTECT },
  },
];

/** Question id -> number of the chosen option, or a list of numbers. */
export type Answers = Record<string, number | number[]>;

const LOANS = QUESTIONS.find((q) => q.id === "loans")!;
const NO_LOANS = LOANS.options.length - 1;
/** Without loans there are no EMIs, so we do not ask. */
const isSkipped = (question: Question, answers: Answers) => {
  const loans = answers.loans;
  return question.id === "emi" && Array.isArray(loans) && loans.length === 1 && loans[0] === NO_LOANS;
};
export const questionsFor = (answers: Answers) => QUESTIONS.filter((q) => !isSkipped(q, answers));

/** Undefined: no real answer. Null: the question does not fit this person. */
function pointsOf(question: Question, answers: Answers): number | null | undefined {
  if (isSkipped(question, answers)) return question.max;
  const answer = answers[question.id];
  if (!question.isMulti) return typeof answer === "number" ? question.options[answer]?.points : undefined;
  if (!Array.isArray(answer) || !answer.length || !answer.every((i) => typeof i === "number" && question.options[i])) return undefined;
  return Math.min(...answer.map((i) => question.options[i].points ?? question.max));
}
export const isDone = (answers: Answers) => QUESTIONS.every((q) => pointsOf(q, answers) !== undefined);

/** 0 to 100. Questions that do not fit the person are left out, so nobody loses or wins points with them. */
export function scoreOf(answers: Answers): number {
  let points = 0;
  let max = 0;
  for (const q of QUESTIONS) {
    const got = pointsOf(q, answers);
    if (got === null || got === undefined) continue;
    points += got;
    max += q.max;
  }
  return max ? Math.round((points / max) * 100) : 0;
}

/** The next things to do. Big holes first, and inside each group the most urgent first. */
export function nextSteps(answers: Answers, count = 3) {
  const open = QUESTIONS.flatMap((q) => {
    const got = pointsOf(q, answers);
    return got === null || got === undefined || got >= q.max * 0.9 ? [] : [{ ...q.todo, id: q.id, isBig: got <= q.max / 2 }];
  });
  return [...open.filter((s) => s.isBig), ...open.filter((s) => !s.isBig)].slice(0, count);
}

export const LEVELS = [
  { from: 80, name: "Strong", text: "Your base is strong. Keep it, and check again once a year." },
  { from: 60, name: "Good start", text: "You already have important things in place. A few holes are left." },
  { from: 40, name: "Needs work", text: "One bad month could hurt you. Close the biggest holes before you invest more." },
  { from: 0, name: "Start with the basics", text: "Many people start here. Take one step at a time, and begin with the first one below." },
];
export const levelOf = (score: number) => LEVELS.find((level) => score >= level.from)!;

// ── Saved in this browser ───────────────────────────────────

const KEY = "money-check";
export interface SavedCheck { answers: Answers; at: number; previous: number | null }

/** Broken, old or strange data counts as "not done yet". */
export function readCheck(): SavedCheck | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!saved || typeof saved.answers !== "object" || !saved.answers || !isDone(saved.answers) || !Number.isFinite(saved.at)) return null;
    const answers = Object.fromEntries(questionsFor(saved.answers).map((q) => [q.id, saved.answers[q.id]]));
    const previous = Number.isInteger(saved.previous) && saved.previous >= 0 && saved.previous <= 100 ? saved.previous : null;
    return { answers, at: saved.at, previous };
  } catch {
    return null;
  }
}

export function saveCheck(check: SavedCheck | null) {
  try {
    if (check) localStorage.setItem(KEY, JSON.stringify(check));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage is blocked. The result still shows until the page is closed.
  }
}
