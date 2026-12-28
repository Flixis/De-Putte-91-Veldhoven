---
trigger: always_on
description: Every task starts with a GitHub issue and a PR; its work log is the issue's comment thread, posted as things are found, changed and decided.
---

# Work Log Protocol (GitHub issue + PR)

Every task that changes files keeps a work log, and that log lives on GitHub: **first an issue, then a PR**, and every finding, change, decision, adjustment and verification is posted as a **comment on the issue** as it happens. Later agents and the user read the issue thread to see why things are the way they are (section 6). There are no local work-log files.

Use the `gh` CLI for all of it (repo: `Flixis/De-Putte-91-Veldhoven`).

## 1. When a log is required
- **Required:** any task that edits code, scenes, prices, rules, or docs, or that makes an interior or design decision (furniture, colours, layout, what to buy or skip), even if nothing is committed in the end.
- **Not required:** pure questions, read-only investigation that changes nothing, and one-line typo fixes. If an investigation leads to a decision ("we will not do X because Y"), open an issue and log it.
- One issue per task. Never mix two unrelated tasks in one issue. If the user already named an issue, use it instead of opening a new one.

## 2. Order of work
1. **Issue first**, before the first code change: `gh issue create --title "<task>" --label <bug|enhancement|documentation> --body-file -`. The body is the living summary (template below).
2. **Branch from it:** `<type>/issue-<n>-<short-slug>` (for example `feature/issue-8-plan-v4`), never on `main`. Put the branch name in the issue body.
3. **Draft PR** after the first commit is pushed: `gh pr create --draft`, body starts with `Closes #<n>`. Put the PR number in the issue body.
4. **Log as you go** (section 3) until the task is done.
5. **Finish** (section 5).

Issue body template (edit it with `gh issue edit <n> --body-file -` whenever status, branch or PR changes; it is a summary, not the log):

```markdown
## Goal
What the user asked for, in one or two sentences.

## Status
- **Status:** Active | Done | Abandoned
- **Branch:** `<branch>`
- **PR:** #<n>

The comments below are this task's work log.
```

## 3. Logging: one comment per event
Post a comment whenever you find, change, decide or verify something related to the task (`gh issue comment <n> --body-file -`). Post at the end of each logical step, before moving on, not once at the very end and not for every tool call. GitHub timestamps the comments, so no dates are needed.

### Shell quoting for GitHub bodies, comments, and `git commit`
Always pass multi-line markdown to `gh issue create/edit/comment --body-file -`, `gh pr create/edit --body-file -`, and `git commit -F -` through a **verbatim (non-expanding)** block so backticks, `$`, and paths survive unchanged:
- **Windows PowerShell 5.1:** Use a **single-quoted** here-string (`@' ... '@ | gh issue comment <n> --body-file -`), never a double-quoted one.
- **Bash / POSIX shells:** Use a **single-quoted** heredoc (`<<'EOF'`).

Each comment starts with its type in bold, then short bullets written for a reader who was not in the conversation:

| Type | Use it for |
| :--- | :--- |
| `**Finding**` | What the investigation turned up: root causes, relevant code (`path:line`), constraints, surprises. |
| `**Decision**` | Every "big decision", who made it (user / agent), why, and which alternatives were rejected and why. |
| `**Change**` | What changed and where (files / modules), with the commit hash once it exists. |
| `**Adjustment**` | Course corrections: what was tried, why it was changed or reverted, bugs found along the way, mistakes and how they were fixed. |
| `**Verification**` | Checks run and their results (README §4 validation commands, pictures of the 3D view, plan totals), and anything that could not be verified. |
| `**Follow-up**` | Work left open, known gaps, ideas for later (open a separate issue for real follow-up work and link it). |

- **Decisions** must cover every choice the user makes about the home: what they like, what they reject and why, what they postpone, and budget choices. Also log data formats, new dependencies and changes to how the app works. Record the reason, not only the outcome.
- Mark who decided: `(user)` or `(agent)`. Never present an agent's choice as the user's.
- Comments are append-only: to correct one, post a new `**Adjustment**` instead of editing history.
- Things that come up in the PR (review comments, CI failures) are logged on the issue too, with a link to the PR comment or run.
- **This repo and its issues are public.** Never post secrets, personal details (income, contacts, daily routine, when the home is empty) or private conversations. Summarize a decision instead of quoting the user.
- If `gh` is unavailable (offline, not authenticated), keep the entries in your notes and post them as soon as it works again; say so to the user.

## 4. Commits and the PR
- Commit messages may reference the issue (`Refs #<n>`).
- The PR description is the reviewer's summary: what changed, how it was verified, `Closes #<n>`. It links to the issue for the full log instead of repeating it.

## 5. Finishing a task
When the work is done (or the user abandons it):
1. Post a final `**Verification**` comment, and a `**Follow-up**` comment if anything is left open.
2. Update the issue body: **Status** `Done` (or `Abandoned` with the reason).
3. Mark the PR ready (`gh pr ready <n>`). Merging it closes the issue through `Closes #<n>`. **Never merge until the user clearly says to put it live.** Merging to `main` updates the live page. Liking a picture or saying it belongs in the live version is not enough: show it on the local server first, then ask. Never use an admin override without a clear yes.
4. If abandoned: close the issue with `gh issue close <n> --reason "not planned" --comment "<why>"` and close the draft PR.

If a task is continued later, open a new issue that links the old one instead of reopening it.

## 6. Finding out why things are the way they are
Before changing something whose reason is unclear, or when the user asks why something was done, read its history on GitHub. The issues and PRs are the project's decision record; there is no local archive.

- **From the code:** `git log --follow -- <path>` or `git blame <path>`; commit messages reference `#<n>`, and merge commits name the PR. Then `gh pr view <n> --comments` and the issue it closes.
- **From a topic:** `gh issue list --state all --search "<words>"` and `gh pr list --state all --search "<words>"`.
- **Read the log:** `gh issue view <n> --comments`. Look for `**Decision**` comments first, then `**Adjustment**` and `**Follow-up**`.
- Decisions about the living room from before this rule existed are collected in issue #8.

## 7. Personal taste
[`docs/TASTE.md`](../../docs/TASTE.md) describes what the user likes and dislikes, with example pictures.

- **Read it** before proposing furniture, colours, decoration or a layout.
- **Update it** in the same task when the user reacts to something: add what it was, yes or no, their reason if they gave one, and how sure it is. Never fill in a reason they did not give.
- **Add a picture** to `docs/taste/` when a render made the difference: JPG, 700 px wide, under 100 KB, named `yes-`, `ok-` or `no-` plus what it shows. Look at it before you describe it.
- **When taste changes,** change the entry and log the change as a `**Decision**` comment. The file holds what is true now; the issues hold the history.
- The file is public, so the privacy rule in section 3 applies. Taste only, nothing about their life.

---

If a decision you need is not recorded anywhere, ask the user, and record the answer as a `**Decision**` comment on your task's issue.
