---
name: nbu-git-release
description: >-
  Use this skill whenever the user asks to commit, push, or publish changes of the NBU project to GitHub
  (https://github.com/fredfontes/NBU.git). Enforces using the economical flash_lite subagent and creating
  a sequential 0.0x backup branch on every push to main.
---

# NBU Git Release & Backup Workflow

## Mandatory Model Policy
- **Always delegate** Git commit/push operations to a subagent invoked with `Model: "flash_lite"` (most economical model). Never spend a heavier model running repetitive git commands directly.

## Steps
1. Verify working tree status (`git status`) and ensure temporary files are excluded by `.gitignore`.
2. Check existing remote branches on `origin` (`git ls-remote --heads origin`) to find the highest `0.0x` backup branch (e.g., `0.01`, `0.02`). Increment by `0.01` (zero-padded to 2 decimal places, e.g., `0.02`, `0.03`, ..., `0.10`).
3. Stage and commit all intended changes on `main` (`git add -A; git commit -m "<mensagem>"`).
4. Push `main` to `origin` (`git push origin main`).
5. Create/update the sequential backup branch at `main` and push it (`git branch -f <0.0x> main; git push origin <0.0x>`).
6. **Mandatory Verification:** Run `git ls-remote --heads origin` and confirm that BOTH `refs/heads/main` and `refs/heads/<0.0x>` point to the exact same commit hash before reporting success.

## Windows / Google Drive Notes
- Shell is Windows PowerShell 5.1: use `;` instead of `&&` or `||`.
- Because the workspace is on `H:\` (Google Drive) and pushes require network, run with `BypassSandbox: true` if sandboxed access to `H:\` or GitHub fails.
