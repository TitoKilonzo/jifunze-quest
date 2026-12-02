# Project board setup (JQ-809)

One GitHub issue per backlog ticket (`CONTRIBUTING.md`, rule 2), shown on one GitHub Project board.

## 1. Create the issues

Needs the GitHub CLI (`gh auth login`) and write access to the repository.

```bash
node scripts/create-github-issues.mjs                 # dry run: lists tickets, labels and assignees
node scripts/create-github-issues.mjs --apply         # creates labels and issues (skips ones that exist)
node scripts/create-github-issues.mjs --apply --only JQ-809,JQ-801   # a subset
```

Each issue gets the title `JQ-xxx: ...`, the acceptance text, dependencies, a suggested branch name, and labels `priority:`, `size:`, `role:` and `epic:`. It is assigned from the `team5` column of `docs/backlog.csv` (M1 to M5, mapped to the GitHub handles in `CONTRIBUTORS.md`). Check that mapping in the dry run first.

## 2. Create the board

GitHub: Projects > New project > Board, named "Jifunze Quest".

| Column | Meaning |
|---|---|
| Backlog | Not started, or waiting on a dependency (`depends_on` in the issue). |
| Ready | Dependencies done; the owner can start. |
| In progress | Branch `feature/JQ-xxx-...` exists. |
| In review | Pull request open; someone other than the author reviews. |
| Done | Merged, and `docs/backlog.csv` and `docs/PROJECT_STATUS.md` updated. |

Suggested setup: add fields from the labels (Priority, Size, Role, Epic), group by Assignee for stand-ups, and turn on the built-in workflows "Item closed > Done" and "Pull request merged > Done".

To add all issues to the board from the command line: `gh auth refresh -s project`, then `gh project item-add <project-number> --owner <owner> --url <issue-url>` for each issue.

## 3. Keep it honest

- The CSV and `docs/BACKLOG.md` remain the source of truth for scope. The board shows status only.
- A ticket moves to Done only when its "Done when" text is true, not when the code is merged.
