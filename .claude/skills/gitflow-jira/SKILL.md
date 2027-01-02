---
name: gitflow-jira
description: Gitflow branching rules, JIRA ticket workflow, and sprint-end release checklist for this project
---

## Gitflow Branching Strategy

This project follows **standard Gitflow**. Never deviate from these rules.

| Branch type | Cut from | Merges into | Naming |
|-------------|----------|-------------|--------|
| Feature | `develop` | `develop` | `KAN-XX-short-description` |
| Release | `develop` | `main` + `develop` | `release/X.Y.Z` |
| Hotfix | `main` | `main` + `develop` | `hotfix/short-description` |

- **`main`** — production only. Never commit or branch directly from it except for hotfixes.
- **`develop`** — integration branch. All feature PRs target this.
- **Features** — always cut from `develop`, always PR back into `develop`.
- **Sprint end** — a release branch is cut from `develop`, merged into `main`, then back into `develop`.
- **If unsure which branch to use — ask before creating the branch.**

---

## JIRA Workflow

- **Project key**: KAN
- **Branch naming**: `KAN-XX-short-description` (e.g. `KAN-45-today-screen-ui`)
- **Commit format**: `KAN-XX: short description` (e.g. `KAN-45: implement progress ring`)
- Linking a branch or PR with the ticket key in its name automatically closes the ticket when merged.

### Ticket Status Rules

| Event | Transition ticket to |
|-------|----------------------|
| Starting a ticket: the first read of it, analysis or review included, before any code | **In Development** |
| PR opened and waiting for review / merge | **Testing** |
| PR merged into develop | **Concluído** |

- **Always** update the Jira ticket status at each of the three transitions above.
- Never leave a ticket in **A fazer** while actively working on it. Reading the ticket, investigating the code, a persona review or a plan is already work: move it to **In Development** in the same turn, before that work starts (owner, 2026-12-19). It stays there until the PR is open.
- Never leave a ticket in **In Development** after the PR has been opened.
- Never leave a ticket in **Testing** after the PR has been merged.

---

## Sprint Boundary Rule

### End-of-Sprint Checklist

When all tickets in a sprint are merged into `develop`, follow these steps **in order** before declaring the sprint done:

1. Cut a `release/X.Y.Z` branch from `develop`. **Before that, clean Dev's stored builds** (KAN-717): Dev and PROD may share one free 0.5 GB, and a full PROD release adds up to about 240 MB. Run `gh workflow run dev-storage-clean.yml --ref develop` and wait for it to finish green. Above 200 MB it deletes them; below, it deletes nothing. It refuses to start while a Dev deploy is running. The size can stay high for a while after a clean, so go by the run's "none left", not by the size.
2. Bump the version in `package.json`
3. PR the release branch into `main`, merge with `--admin` if needed
   - **Warning:** GitHub deletes a branch as soon as its PR merges ("Automatically delete head branches", on since 2026-12-24). `develop` is protected, so step 8 needs a PR: first press **Restore branch** on the merged PR, or push your local copy again. The same applies to a hotfix branch merged into `main` before it reaches `develop`. After step 8 GitHub deletes it again, so step 9 is only the local branch.
4. Tag the release on `main`: `git tag -a vX.Y.Z -m "Release vX.Y.Z"`
5. Push the tag: `git push origin vX.Y.Z`
6. **Deploy the Firestore rules from `main` and read them back.** The merge into `main` starts the `firebase-deploy` workflow (rules, indexes, functions; KAN-645), which deploys to PROD straight away. Wait for it to finish green. Do not repeat it by hand. Only if it failed or did not run, on `main`: `firebase deploy -P prod --only firestore,storage,functions`, on his word. Then fetch the live rules (Firebase MCP `firebase_get_security_rules`, type `firestore`) and diff them against `git show main:firestore.rules`. Any difference stops the release until it is fixed. Then the PROD Worker, also from `main` and on his word: `npm run deploy` in `cloudflare/` (needs Docker), and check that `poi-api.brushaway.app` answers (KAN-681).
7. **Create a GitHub release** on the tag with full release notes — group tickets by feature area, include setup/migration notes if relevant
8. Merge the release branch back into `develop`
9. Delete the release branch
10. Remove the full sprint detail section from CLAUDE.md and mark it as ✅ Done in the Sprint History list
11. Report to the user and wait for Sprint N+1 planning

**Never skip the GitHub release.** Release notes are required for every sprint — they are the handoff document for QA, stakeholders, and future contributors.

**Never skip the rules deploy.** App code that needs rules which aren't live saves on the phone, is refused by the server with `permission-denied`, and the saved item disappears (Sprint 23's rules were never deployed; KAN-575).
