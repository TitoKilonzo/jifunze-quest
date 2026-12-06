import { prisma } from "../../infrastructure/database/prisma";
import { AppError } from "../../shared/errors";

/** Avatars are earned with XP. The thresholds live here, on the server, and nowhere else. */
export const AVATARS = [
  { key: "blue", name: "Zuri Blue", color: "#1565a8", xpRequired: 0 },
  { key: "green", name: "Leaf Green", color: "#2a7f52", xpRequired: 20 },
  { key: "sunset", name: "Sunset Orange", color: "#d95d39", xpRequired: 50 },
  { key: "berry", name: "Berry Purple", color: "#7b4fb3", xpRequired: 100 },
  { key: "rose", name: "Rose Pink", color: "#d6568f", xpRequired: 200 },
] as const;
export type AvatarKey = (typeof AVATARS)[number]["key"];
export const AVATAR_KEYS = AVATARS.map((a) => a.key) as [AvatarKey, ...AvatarKey[]];

const DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }); // YYYY-MM-DD
const dayOf = (date: Date) => DAY.format(date);

/** Seven Nairobi dates for this week, Monday first. */
function currentWeek(now: Date): string[] {
  const today = dayOf(now);
  const weekday = (new Date(`${today}T12:00:00+03:00`).getUTCDay() + 6) % 7; // Monday = 0
  return Array.from({ length: 7 }, (_, i) => dayOf(new Date(now.getTime() + (i - weekday) * 86_400_000)));
}

export async function companionState(learnerId: string, now = new Date()) {
  const [xp, user, passed] = await Promise.all([
    prisma.xpTransaction.aggregate({ where: { learnerId }, _sum: { points: true } }),
    prisma.user.findUnique({ where: { id: learnerId }, select: { avatarKey: true } }),
    // Rows only exist where the guardian allowed results to be stored.
    prisma.assessmentResult.findMany({
      where: { passed: true, attempt: { learnerId } },
      select: { gradedAt: true },
    }),
  ]);
  const totalXp = xp._sum.points ?? 0;
  const options = AVATARS.map((a) => ({ ...a, unlocked: totalXp >= a.xpRequired }));
  const selected = options.find((o) => o.key === user?.avatarKey && o.unlocked)?.key ?? "blue";

  const days = new Set(passed.map((r) => dayOf(r.gradedAt)));
  const week = currentWeek(now);
  const weekDays = week.map((d) => days.has(d));
  return {
    avatar: { selected, totalXp, options },
    // Gentle by design: days learned are only ever added up. Nothing resets or is taken away.
    daily: {
      learnedToday: days.has(dayOf(now)),
      daysThisWeek: weekDays.filter(Boolean).length,
      weekDays,
      totalDaysLearned: days.size,
    },
  };
}

export async function chooseAvatar(learnerId: string, key: AvatarKey) {
  const state = await companionState(learnerId);
  const option = state.avatar.options.find((o) => o.key === key);
  if (!option?.unlocked) throw new AppError(403, "AVATAR_LOCKED", "Earn more XP to unlock this avatar.");
  await prisma.user.update({ where: { id: learnerId }, data: { avatarKey: key } });
  return companionState(learnerId);
}
