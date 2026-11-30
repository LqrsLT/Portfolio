# repo-migration — a clean Portfolio repo that can go public

## Why

Portfolio should be public (content-pass, 2026-11-29). A history scan on 2026-11-30
found two things that must never be public:

- Lars's home addresses (public IP, LAN, router, Tailscale) in old versions of
  `.claude/dev/{active,proposed}/site-over-ssh/EXPOSURE.md`. The tree is redacted
  since `e955d4a`, the history is not.
- An ssh private host key, `ssh/.keys/host_ed25519`, in merge `455b1fd`. No branch
  holds it any more, only GitHub's `refs/pull/9..16`. Lars confirmed it was only
  ever used locally, so it needs no rotation.

`refs/pull/*` cannot be rewritten or force-pushed, and they show on the PR pages of a
public repo. Rewriting this repo in place is not enough without a GitHub Support
purge. Lars chose (2026-11-30): a new repo carrying the rewritten history, then the
old one is deleted and work continues in the new one.

## What carries over and what does not

- Carries: every branch and commit, rewritten. Merge commits still say
  `Merge pull request #N`, so the PR trail is readable from `git log`.
- Does not: PR pages, review threads and comments. GitHub cannot move them. They
  go when the old repo is deleted.
- Every commit hash changes. Every local clone and worktree has to be re-cloned.

## Steps

- [x] **1. Scan** RGB-led-Lamp, VolumetricDisplay and Portfolio history (2026-11-30).
      The first two are clean. Portfolio: the addresses and the key above.
- [x] **2. Rewrite** a mirror of the local repo in the scratchpad with
      `git filter-repo`: the four addresses become the placeholders EXPOSURE.md
      uses now, `ssh/.keys/` is dropped, `refs/pull/*` and `worktree-agent-*` refs
      are left out. Done 2026-11-30, re-scan clean: no address, no key bytes, no
      file under `ssh/.keys/`. `main` is taken from `origin/main` (it held 3 commits
      local `main` lacked). Local `main`'s 6 unpushed commits ride along as
      `main-local` until release step 4 reconciles them. The old repo had no
      secrets, variables, branch protection or issues, so nothing else is lost.
- [x] **3. Lars confirms** the outward steps below.
- [x] **4. Rename** the old repo to `Portfolio-old` (private, archived), create a new
      private `LqrsLT/Portfolio`, push the rewritten branches, set default branch.
      Done 2026-11-30, all 31 branches. Pushing workflow files needed the `workflow`
      scope on the gh token (`gh auth refresh -s workflow`).
- [x] **5. Lars flips** the new repo public after a look. Done 2026-11-30.
- [x] **6. Local clone moved over** on 2026-11-30 without a re-clone: every local
      branch points at its rewritten twin (same files, only EXPOSURE.md differs where
      a tip predated the redaction). Local `main` keeps its 6 unpushed commits for
      release step 4. Left: `fix/db-init-mount`, whose worktree holds another
      session's uncommitted work on the old history. Dropped by Lars instead: it was
      a half-finished rename that would have broken the role script mount.
- [x] **5b. Ruleset on `main`** (2026-11-30, after the repo went public): no
      deletion, no force push, changes only through a pull request, no bypass.
- [x] **7. `Portfolio-old` stays archived** for now (Lars, 2026-11-30). Not deleted;
      whether it ever goes is Lars's call.

## Decisions

- New repo, not an in-place rewrite (Lars, 2026-11-30).
- The host key was local only, no rotation (Lars, 2026-11-30).
