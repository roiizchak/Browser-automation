# Shell Aliases for Claude Code

Two shell aliases streamline launching Claude Code sessions with this workspace.

---

## PowerShell (Windows)

Add these to your PowerShell profile (`$PROFILE`):

```powershell
function gs { Set-Location "C:\Claude\General use"; claude "/prime" }
function gr { Set-Location "C:\Claude\General use"; claude --dangerously-skip-permissions "/prime" }
```

To find and edit your profile: `notepad $PROFILE`
Then reload: `. $PROFILE`

## Bash / Zsh (macOS / Linux)

Add these to your `~/.zshrc` or `~/.bashrc`:

```bash
alias gs='cd "$HOME/Claude/General use" && claude "/prime"'
alias gr='cd "$HOME/Claude/General use" && claude --dangerously-skip-permissions "/prime"'
```

Then reload: `source ~/.zshrc`

---

## The Aliases

### `gs` -- General Safe

Launches Claude Code in the General Use workspace and immediately runs `/prime` to load workspace context. Claude will ask for permission before executing commands, reading sensitive files, or making changes.

**Use when:** Starting a new session where you want to review and approve each action.

### `gr` -- General Run

Launches Claude Code in the General Use workspace with permission prompts disabled, then runs `/prime`. Claude can execute commands and make changes without asking for approval.

**Use when:** You trust the task, want faster iteration, or are doing routine work where constant approvals slow you down.

## Why Both?

- **`gs`** gives you oversight -- good for unfamiliar tasks, sensitive operations, or when you want to learn what Claude is doing
- **`gr`** gives you speed -- good for familiar workflows where you trust Claude to operate autonomously

Both run `/prime` automatically so Claude starts every session fully oriented to your workspace, goals, and context.

## Note

The N8N workspace uses `cs`/`cr` aliases. These use `gs`/`gr` to avoid conflicts when both workspaces are in use.
