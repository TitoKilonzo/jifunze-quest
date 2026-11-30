import type { RequestHandler } from "express";

/** Placeholder for work that belongs to a team member. See docs/BACKLOG.md. */
export const todo =
  (ticket: string, owner: string, summary: string): RequestHandler =>
  (_req, res) => {
    res.status(501).json({ error: { code: "NOT_IMPLEMENTED", ticket, owner, message: summary } });
  };
