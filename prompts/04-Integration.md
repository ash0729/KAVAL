# Paste into the lead session only during a merge window
Pause feature edits and collect the three tested commit SHAs. Switch workspace to the original KAVAL folder, not a feature worktree. You are still Opus. Read AGENTS.md. Confirm clean status, git worktree list, main and a known last-good tag. Use a new candidate branch for each window. Do not push or delete branches. The following is a PowerShell example for window 01. Stop on any unexpected status or nonzero command. Substitute actual approved hashes for the three example refs when branches are moving.

    git status --short
    git switch -c release/window-01 main
    git diff --name-only main...agent/core
    git diff --name-only main...agent/ui
    git diff --name-only main...agent/qa
    git merge --no-ff agent/core -m "Integrate core"
    git merge --no-ff agent/ui -m "Integrate interface"
    git merge --no-ff agent/qa -m "Integrate QA"
    python scripts/check.py --browser
    git status --short

Verify each delta is confined to its folder since the common parent before merging. Run additional owner suites from the handoffs including service tests. The flow harness is a minimal DOM substitute. Keep full browser coverage if an interface change exceeds its capabilities. Test the integrated result without network on a Windows laptop. Confirm no fresh personal data, secret, local DB or generated caches. Save only intended integration output.

    git add -- KAVAL-Demo.html
    git commit -m "Build reviewed offline candidate"
    git switch main
    git merge --ff-only release/window-01
    git tag demo-rc1
    git worktree list

Skip the commit if there is no generated diff. Only tag demo-dec24 after the final gate. In each clean feature workspace after acceptance run git merge --ff-only main before new work. If an owner already made further commits, ask the owner to merge main on their own branch and retest instead. Never rewrite history. Return lead to its core workspace.

On conflict during a merge, run git merge --abort while the merge is active, preserve changes, route a reproduction to the owner. On a failed test after successful merges leave the candidate branch unpromoted. Keep main unchanged. Fix in the owning branch, then start a fresh candidate from main with all approved SHAs. To rehearse any prior tag in a new clean folder use git worktree add --detach ../KAVAL-backup demo-v0. Do not use reset --hard, clean -fd, force push or shared mutable output folders.
