#!/usr/bin/env node
/**
 * Creates one GitHub issue per ticket in docs/backlog.csv (CONTRIBUTING.md rule 2) and the labels
 * they use. Safe to rerun: tickets whose issue already exists (title starts with the ticket id) are skipped.
 *
 *   node scripts/create-github-issues.mjs                      # dry run: prints what it would do
 *   node scripts/create-github-issues.mjs --apply              # needs the GitHub CLI: gh auth login
 *   node scripts/create-github-issues.mjs --apply --only JQ-809,JQ-801
 *   node scripts/create-github-issues.mjs --repo owner/name    # default: the repository of the current folder
 *
 * Add the issues to the project board afterwards (docs/PROJECT_BOARD.md).
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const apply = args.includes("--apply");
const repoArgs = flag("--repo") ? ["--repo", flag("--repo")] : [];
const only = flag("--only")?.split(",").map((s) => s.trim());
const team = flag("--team") ?? "5";

// docs/TEAM_ALLOCATION.md slots -> GitHub handles (docs/../CONTRIBUTORS.md).
const handles = { M1: "DELMUS1M", M2: "mutiesolomwi-stack", M3: "TitoKilonzo", M4: "wemaE", M5: "WanjikuK60" };

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      field = "";
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const tickets = parseCsv(readFileSync(new URL("../docs/backlog.csv", import.meta.url), "utf8")).filter(
  (t) => !only || only.includes(t.id),
);
if (tickets.length === 0) {
  console.error("No tickets selected.");
  process.exit(2);
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .slice(0, 5)
    .join("-");

const labelsFor = (t) => [`priority:${t.priority}`, `size:${t.size}`, `role:${t.role}`, `epic:${t.epic}`];
const labelColour = (name) =>
  name.startsWith("priority:") ? "C8102E" : name.startsWith("size:") ? "8EC5DE" : name.startsWith("role:") ? "102A3A" : "F5F9FC";

const body = (t) =>
  [
    `**Epic:** ${t.epic}  `,
    `**Role:** ${t.role}  `,
    `**Priority:** ${t.priority}  **Size:** ${t.size}`,
    "",
    "## Done when",
    t.acceptance,
    "",
    `## Depends on`,
    t.depends_on || "Nothing",
    "",
    "## Working notes",
    `- Branch from \`develop\`: \`feature/${t.id}-${slug(t.title.replace(/^[A-Z]+-\d+\s*/, ""))}\``,
    "- One ticket per pull request, reviewed by someone else. See `CONTRIBUTING.md` for the definition of done.",
    "- When finished, update `docs/backlog.csv` and `docs/PROJECT_STATUS.md` in the same pull request.",
    "",
    "Source of truth: `docs/BACKLOG.md` and `docs/backlog.csv`.",
  ].join("\n");

const gh = (...a) => execFileSync("gh", [...a], { encoding: "utf8" });

const allLabels = [...new Set(tickets.flatMap(labelsFor))];
console.log(`${apply ? "Applying" : "Dry run:"} ${tickets.length} ticket(s), ${allLabels.length} label(s), team of ${team}.\n`);

if (apply) {
  for (const name of allLabels) gh("label", "create", name, "--color", labelColour(name), "--force", ...repoArgs);
}

for (const t of tickets) {
  const title = `${t.id}: ${t.title}`;
  const assignee = handles[t[`team${team}`]];
  const cmd = ["issue", "create", "--title", title, "--body", body(t), ...labelsFor(t).flatMap((l) => ["--label", l]), ...(assignee ? ["--assignee", assignee] : []), ...repoArgs];
  if (!apply) {
    console.log(`${title}  [${labelsFor(t).join(", ")}]  -> ${assignee ?? "unassigned"}`);
    continue;
  }
  const existing = JSON.parse(gh("issue", "list", "--state", "all", "--search", `"${t.id}:" in:title`, "--json", "number,title", ...repoArgs));
  if (existing.some((i) => i.title.startsWith(`${t.id}:`))) {
    console.log(`skip   ${title} (issue exists)`);
    continue;
  }
  console.log(`create ${title} -> ${gh(...cmd).trim()}`);
}
