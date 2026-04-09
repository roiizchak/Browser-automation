# Agent Teams -- Master Reference Guide

> Source: https://code.claude.com/docs/en/agent-teams (v2.1.32+)
> Last updated: 2026-03-23

---

## 1. Quick Decision Framework

| Factor | Single Session | Sub-agents | Agent Teams |
| -------- | --------------- | ------------ | ------------- |
| **Context** | Shared conversation | Own window, results return to caller | Own window, fully independent |
| **Communication** | N/A | Report back to main agent only | Teammates message each other directly |
| **Coordination** | You manage everything | Main agent manages all work | Shared task list with self-coordination |
| **Best for** | Sequential work, same-file edits, dependent steps | Focused tasks where only the result matters | Complex work requiring discussion and collaboration |
| **Token cost** | Lowest | Medium (results summarized back) | Highest (each teammate is a separate instance) |
| **Parallel work** | No | Yes (fire-and-forget) | Yes (coordinated) |

**Use single session** when: tasks are sequential, edits target the same files, or work has many dependencies.

**Use sub-agents** when: you need quick focused workers that report back, want to isolate verbose output, or enforce tool restrictions. No inter-agent communication needed.

**Use agent teams** when: teammates need to share findings, challenge each other, coordinate on their own, or work across multiple independent areas simultaneously.

---

## 2. Prerequisites

### Enable the feature (experimental)

Add to `settings.json`:

```json
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

Or set the environment variable directly: `export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`

### Version requirement

Claude Code v2.1.32 or later. Check with `claude --version`.

### Split panes (optional)

Requires `tmux` or iTerm2 with `it2` CLI. Not supported in VS Code terminal, Windows Terminal, or Ghostty.

---

## 3. Architecture

| Component | Role |
| ----------- | ------ |
| **Team Lead** | The main Claude Code session. Creates the team, spawns teammates, coordinates work. |
| **Teammates** | Separate Claude Code instances. Each works on assigned tasks independently. |
| **Task List** | Shared list of work items. Teammates claim and complete tasks. Three states: pending, in progress, completed. Tasks can have dependencies. |
| **Mailbox** | Messaging system for inter-agent communication. |

### File locations

- Team config: `~/.claude/teams/{team-name}/config.json`
- Task list: `~/.claude/tasks/{team-name}/`

The team config contains a `members` array with each teammate's name, agent ID, and agent type. Teammates can read this file to discover other team members.

### How teams start

1. **You request a team** -- explicitly ask Claude to create an agent team
2. **Claude proposes a team** -- Claude determines the task benefits from parallel work, suggests creating a team, you confirm

Claude never creates a team without your approval.

---

## 4. Starting a Team

Tell Claude in natural language what you need. Claude creates the team, spawns teammates, and coordinates.

### Basic start

```
Create an agent team to [describe task]. Spawn teammates for:
- [role 1]
- [role 2]
- [role 3]
```

### Specify count and model

```
Create a team with 4 teammates to refactor these modules in parallel.
Use Sonnet for each teammate.
```

### Teammates load project context automatically

Each teammate gets: CLAUDE.md, MCP servers, skills, plus the spawn prompt from the lead. The lead's conversation history does NOT carry over.

---

## 5. Display Modes

### In-process (default)

- All teammates run inside your main terminal
- `Shift+Down` to cycle through teammates
- `Enter` to view a teammate's session
- `Escape` to interrupt their current turn
- `Ctrl+T` to toggle the task list
- Works in any terminal

### Split panes

- Each teammate gets its own pane
- Click into a pane to interact directly
- Requires tmux or iTerm2

### Configuration

In `settings.json`:

```json
{
  "teammateMode": "in-process"
}
```

Options: `"auto"` (default -- uses split panes if inside tmux, otherwise in-process), `"in-process"`, `"tmux"`.

Per-session override:

```bash
claude --teammate-mode in-process
```

---

## 6. Controlling the Team

### Task assignment

- **Lead assigns**: tell the lead which task to give to which teammate
- **Self-claim**: after finishing a task, a teammate picks up the next unassigned, unblocked task automatically
- File locking prevents race conditions on simultaneous claims

### Task dependencies

Tasks can depend on other tasks. A pending task with unresolved dependencies cannot be claimed until those dependencies are completed. The system manages this automatically.

### Plan approval for teammates

Require teammates to plan before implementing (read-only mode until approved):

```
Spawn an architect teammate to refactor the authentication module.
Require plan approval before they make any changes.
```

When the teammate finishes planning, it sends a plan approval request to the lead. The lead reviews and approves or rejects with feedback. Rejected teammates stay in plan mode, revise, and resubmit.

Influence the lead's judgment with criteria:

```
Only approve plans that include test coverage.
Reject plans that modify the database schema.
```

### Direct messaging

- **In-process**: `Shift+Down` to cycle to a teammate, then type
- **Split panes**: click into the teammate's pane

### Messaging types

- **message**: send to one specific teammate
- **broadcast**: send to all teammates simultaneously (use sparingly -- costs scale with team size)

---

## 7. Communication

### Automatic delivery

- Messages between teammates are delivered automatically (no polling)
- Idle notifications: when a teammate finishes, the lead is notified automatically
- Shared task list: all agents see task status and can claim available work

### What teammates receive at spawn

- CLAUDE.md files from working directory
- MCP servers
- Skills
- Spawn prompt from the lead
- NOT the lead's conversation history

---

## 8. Hooks

Two team-specific hook events:

| Hook | When it fires | Exit code 2 behavior |
| ------ | -------------- | --------------------- |
| `TeammateIdle` | A teammate is about to go idle | Sends feedback, keeps the teammate working |
| `TaskCompleted` | A task is being marked complete | Prevents completion, sends feedback |

Configure in `settings.json`:

```json
{
  "hooks": {
    "TeammateIdle": [
      {
        "hooks": [
          { "type": "command", "command": "./scripts/check-idle-teammate.sh" }
        ]
      }
    ],
    "TaskCompleted": [
      {
        "hooks": [
          { "type": "command", "command": "./scripts/validate-task-completion.sh" }
        ]
      }
    ]
  }
}
```

Exit code 2 = block the action and send the stderr message as feedback.

---

## 9. Shutdown & Cleanup

### Shut down a teammate

```
Ask the researcher teammate to shut down
```
The teammate can approve (exits gracefully) or reject with an explanation. Teammates finish their current request/tool call before shutting down.

### Clean up the team

```
Clean up the team
```

- Removes shared team resources
- Fails if active teammates are still running -- shut them down first
- ALWAYS use the lead to clean up (not teammates)

### Orphaned tmux sessions

```bash
tmux ls
tmux kill-session -t <session-name>
```

---

## 10. Token Cost

- Each teammate has its own context window
- Token usage scales linearly with active teammates
- **Worth it for**: research, review, new feature work, debugging with multiple hypotheses
- **Not worth it for**: routine tasks, sequential work, same-file edits
- More teammates = more communication overhead + potential conflicts

---

## 11. Best Practices

### Team size

- Start with **3-5 teammates** for most workflows
- Three focused teammates often outperform five scattered ones
- Scale up only when work genuinely benefits from simultaneity

### Task sizing

- **5-6 tasks per teammate** keeps everyone productive
- Too small: coordination overhead exceeds benefit
- Too large: teammates work too long without check-ins
- Just right: self-contained units that produce a clear deliverable (a function, a test file, a review)

If the lead isn't creating enough tasks:

```
Split the work into smaller pieces. Aim for 5-6 tasks per teammate.
```

### Give teammates enough context

Include task-specific details in the spawn prompt since conversation history doesn't carry over:

```
Spawn a security reviewer teammate with the prompt: "Review the authentication module
at src/auth/ for security vulnerabilities. Focus on token handling, session
management, and input validation. The app uses JWT tokens stored in
httpOnly cookies. Report any issues with severity ratings."
```

### Avoid file conflicts

Break work so each teammate owns a different set of files. Two teammates editing the same file leads to overwrites.

### Monitor and steer

Check in on progress, redirect failing approaches, synthesize findings as they come in. Don't let teams run unattended too long.

### Wait for teammates

If the lead starts implementing instead of waiting:

```
Wait for your teammates to complete their tasks before proceeding.
```

### Start with read-only tasks

If new to teams, start with: reviewing a PR, researching a library, investigating a bug. Clear boundaries, no code-writing coordination challenges.

### Pre-approve permissions

Teammate permission requests bubble up to the lead. Pre-approve common operations in permission settings before spawning to reduce friction.

---

## 12. Use Case Templates

### Parallel Code Review

```
Create an agent team to review PR #142. Spawn three reviewers:
- One focused on security implications
- One checking performance impact
- One validating test coverage
Have them each review and report findings.
```

### Competing Hypotheses Debugging

```
Users report [describe bug]. Spawn 5 agent teammates to investigate different
hypotheses. Have them talk to each other to try to disprove each other's
theories, like a scientific debate. Update the findings doc with whatever
consensus emerges.
```

### Cross-Layer Feature Work

```
Create an agent team to implement [feature]. Spawn teammates:
- Frontend: handles UI components in src/components/
- Backend: handles API endpoints in src/api/
- Tests: writes integration and unit tests in tests/
Each teammate owns their own files. Coordinate through the task list.
```

### Multi-Angle Research

```
Create an agent team to explore [topic] from different angles:
- One teammate on UX implications
- One on technical architecture
- One playing devil's advocate
Have them challenge each other's findings before synthesizing.
```

### Module-Parallel Refactor

```
Create a team with 4 teammates to refactor these modules in parallel.
Use Sonnet for each teammate. Each teammate owns one module:
- Teammate 1: src/auth/
- Teammate 2: src/billing/
- Teammate 3: src/notifications/
- Teammate 4: src/analytics/
Require plan approval before they make any changes.
```

---

## 13. Limitations

| Limitation | Detail |
| ----------- | -------- |
| No session resumption | `/resume` and `/rewind` don't restore in-process teammates. Tell the lead to spawn new ones after resuming. |
| Task status can lag | Teammates sometimes fail to mark tasks complete. Check manually or tell the lead to nudge. |
| Slow shutdown | Teammates finish current request/tool call before exiting. |
| One team per session | Clean up current team before starting a new one. |
| No nested teams | Teammates cannot spawn their own teams or teammates. Only the lead manages the team. |
| Fixed lead | The session that creates the team is lead for its lifetime. No promotion or transfer. |
| Permissions at spawn | All teammates start with lead's permission mode. Can change individually after spawning, not at spawn time. |
| Split panes limited | Not supported in VS Code terminal, Windows Terminal, or Ghostty. Requires tmux or iTerm2. |

---

## 14. Troubleshooting

| Problem | Fix |
| --------- | ----- |
| Teammates not appearing | In in-process mode, press `Shift+Down` to cycle. Check task complexity (Claude decides if a team is warranted). For split panes, verify `which tmux`. |
| Too many permission prompts | Pre-approve common operations in permission settings before spawning. |
| Teammates stopping on errors | Check output via `Shift+Down` or click pane. Give additional instructions or spawn a replacement. |
| Lead shuts down early | Tell it to keep going. Tell it to wait for teammates before proceeding. |
| Orphaned tmux sessions | `tmux ls` then `tmux kill-session -t <name>`. |

---

## 15. Sub-agents vs Teams -- Full Comparison

| Aspect | Sub-agents | Agent Teams |
| -------- | ----------- | ------------- |
| **Defined in** | `.claude/agents/*.md` (YAML frontmatter) | Created via natural language prompt |
| **Context** | Own window; results return to caller | Own window; fully independent |
| **Communication** | Report back to main agent only | Teammates message each other directly |
| **Coordination** | Main agent manages all work | Shared task list with self-coordination |
| **Spawning** | `Agent` tool with `subagent_type` | Lead spawns teammates based on prompt |
| **Nesting** | Cannot spawn other sub-agents | Cannot spawn nested teams |
| **Persistence** | Can resume via `SendMessage` with agent ID | No session resumption for teammates |
| **Memory** | Optional persistent memory (`user`/`project`/`local` scope) | Uses CLAUDE.md (no dedicated memory) |
| **Hooks** | Full hook support in frontmatter + settings.json | `TeammateIdle` and `TaskCompleted` hooks |
| **Model control** | Per-agent via frontmatter `model` field | Specified in natural language prompt |
| **Tool restriction** | `tools` and `disallowedTools` in frontmatter | Inherits lead's permissions |
| **MCP servers** | Scoped via `mcpServers` frontmatter | Inherits from project |
| **Plan mode** | `permissionMode: plan` in frontmatter | "Require plan approval" in prompt |
| **Isolation** | `isolation: worktree` for git worktree | N/A |
| **Token cost** | Lower (results summarized back) | Higher (each teammate is separate instance) |
| **Best for** | Focused tasks, tool isolation, verbose output containment | Parallel exploration, debate, cross-area coordination |

---

## 16. Sub-agent Definition Quick Reference

Since sub-agents and teams are complementary, here's the sub-agent config format for reference.

### File location priority

1. `--agents` CLI flag (session only, highest priority)
2. `.claude/agents/` (project level)
3. `~/.claude/agents/` (user level)
4. Plugin `agents/` directory (lowest priority)

### Frontmatter fields

| Field | Required | Description |
| ------- | ---------- | ------------- |
| `name` | Yes | Unique identifier (lowercase, hyphens) |
| `description` | Yes | When Claude should delegate to this agent |
| `tools` | No | Allowlist of tools. Inherits all if omitted. |
| `disallowedTools` | No | Denylist. Removed from inherited/specified list. |
| `model` | No | `sonnet`, `opus`, `haiku`, full model ID, or `inherit` (default) |
| `permissionMode` | No | `default`, `acceptEdits`, `dontAsk`, `bypassPermissions`, `plan` |
| `maxTurns` | No | Max agentic turns before stopping |
| `skills` | No | Skills to inject into context at startup |
| `mcpServers` | No | MCP servers (inline definition or string reference) |
| `hooks` | No | Lifecycle hooks scoped to this agent |
| `memory` | No | Persistent memory: `user`, `project`, or `local` |
| `background` | No | `true` to always run in background |
| `effort` | No | `low`, `medium`, `high`, `max` (Opus 4.6 only) |
| `isolation` | No | `worktree` for git worktree isolation |

### Example definition

```markdown
---
name: code-reviewer
description: Reviews code for quality and best practices. Use proactively after code changes.
tools: Read, Glob, Grep, Bash
model: sonnet
memory: project
---

You are a senior code reviewer. When invoked:
1. Run git diff to see recent changes
2. Focus on modified files
3. Provide feedback organized by priority (critical, warnings, suggestions)
```

### Restrict which sub-agents can be spawned

```yaml
tools: Agent(worker, researcher), Read, Bash
```

Only `worker` and `researcher` can be spawned. Omitting `Agent` entirely = no spawning.

### Disable specific sub-agents

In `settings.json`:

```json
{
  "permissions": {
    "deny": ["Agent(Explore)", "Agent(my-custom-agent)"]
  }
}
```

---

## 17. Key Patterns to Remember

1. **Teams for debate, sub-agents for delegation** -- if workers need to talk to each other, use teams. If they just report back, use sub-agents.
2. **3-5 teammates, 5-6 tasks each** -- the sweet spot for most workflows.
3. **Each teammate owns different files** -- prevents overwrites and merge conflicts.
4. **Include context in spawn prompts** -- conversation history doesn't carry over.
5. **Pre-approve permissions** -- reduces friction during team execution.
6. **Lead cleans up, not teammates** -- always shut down teammates first, then clean up via the lead.
7. **Start read-only** -- build confidence with review/research tasks before attempting parallel implementation.
8. **Monitor actively** -- check in, redirect, synthesize. Don't let teams run unattended too long.
9. **broadcast sparingly** -- costs scale with team size.
10. **Plan approval for risky work** -- require it when teammates will modify critical code.

---

## 18. Configuration Reference

> Compiled from codebase audit of settings, environment variables, CLI flags, storage paths, and hook events.

### Environment Variables

| Variable | Value | Purpose |
|----------|-------|---------|
| `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` | `"1"` | Enables the agent teams feature (experimental). Set in `settings.json` under `env` or directly in shell. |

### settings.json Keys

| Key | Options / Default | Description |
|-----|-------------------|-------------|
| `teammateMode` | `"auto"` (default), `"in-process"`, `"tmux"` | Controls how teammate sessions are displayed. `auto` uses split panes if inside tmux, otherwise falls back to in-process. |
| `env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` | `"1"` | Feature flag to enable agent teams |

### CLI Flags

| Flag | Values | Description |
|------|--------|-------------|
| `--teammate-mode` | `in-process`, `tmux`, `auto` | Per-session override of `teammateMode` setting |
| `--version` | -- | Check version; teams require v2.1.32+ |

### Hooks (Team-Specific)

| Hook Event | Trigger | Exit Code 2 Behavior |
|------------|---------|----------------------|
| `TeammateIdle` | Teammate is about to go idle | Sends stderr as feedback, keeps the teammate working. Does NOT unblock dependent tasks -- that is handled by the task completion system. |
| `TaskCompleted` | A task is being marked complete | Prevents completion, sends stderr as feedback. Useful for validation gates. |

### Display Modes

| Mode | Setting Value | Requirements | Behavior |
| ------ | --------------- | -------------- | ---------- |
| In-process | `"in-process"` | Any terminal | All teammates run inside main terminal |
| Split panes | `"tmux"` | tmux or iTerm2 with `it2` CLI | Each teammate gets its own pane |
| Auto | `"auto"` (default) | -- | Split panes if inside tmux; otherwise in-process |

**Not supported for split panes:** VS Code terminal, Windows Terminal, Ghostty.

### Keyboard Shortcuts (In-Process Mode)

| Shortcut | Action |
| ---------- | -------- |
| `Shift+Down` | Cycle through teammates |
| `Enter` | View a teammate's session |
| `Escape` | Interrupt teammate's current turn |
| `Ctrl+T` | Toggle the shared task list |

### Permissions

| Aspect | Behavior |
| -------- | ---------- |
| Default at spawn | All teammates inherit the lead's permission mode |
| Per-teammate change | Only changeable individually AFTER spawning, not at spawn time |
| Plan mode | Requested via natural language at spawn; teammate enters read-only until lead approves |
| Pre-approval | Add to `permissions.allow` before spawning to reduce friction |
| Permission requests | Bubble up to lead automatically; unacknowledged prompts block the teammate indefinitely |

### Storage Locations

| Resource | Path |
| ---------- | ------ |
| Team config | `~/.claude/teams/{team-name}/config.json` |
| Task list | `~/.claude/tasks/{team-name}/` |
| Sub-agent definitions (project) | `.claude/agents/` |
| Sub-agent definitions (user) | `~/.claude/agents/` |
| Sub-agent definitions (CLI, highest priority) | `--agents` flag |
| Sub-agent definitions (plugin, lowest priority) | Plugin `agents/` directory |
| Project settings | `.claude/settings.json` |
| Local/personal settings | `.claude/settings.local.json` |

### Task Management

| Feature | Detail |
| --------- | -------- |
| Task states | `pending`, `in progress`, `completed` |
| Self-claim | Teammate picks up next unassigned, unblocked task automatically after finishing |
| Lead assignment | Lead can explicitly assign tasks to specific teammates |
| File locking | Prevents race conditions on simultaneous claims |
| Dependencies | Tasks can depend on others; blocked tasks cannot be claimed until dependencies complete |
| Optimal task sizing | 5-6 tasks per teammate |
| Known limitation | Teammates sometimes fail to mark tasks complete; manual nudge required |

---

## 19. Use Case Patterns

> Creative scenarios where agent teams provide clear advantages over sub-agents or single sessions. Each pattern includes caveats identified during review.

### Pattern 1: Production Incident War Room

**Scenario:** Platform is down at peak traffic with multiple simultaneous failure hypotheses (database, deployment, third-party dependency).

**Why teams:** Parallel investigation across independent domains with continuous cross-pollination. If the DB agent discovers connection spikes correlating with the deployment timeline, that finding immediately reaches the deployment agent. Sub-agents only report back to lead; they can't challenge or build on each other's live findings.

**Team structure (4 agents):**

- **infra-agent** (Sonnet): Metrics, logs, connection pools, resource saturation
- **deployment-agent** (Sonnet): Diffs recent deploy, traces changed code paths
- **external-agent** (Sonnet): Third-party status pages, API response codes, timeouts
- **timeline-agent** (Sonnet): Builds unified incident timeline, correlates findings

**Workflow:** Investigators run in parallel, messaging timeline-agent with findings. Timeline-agent spots correlations and alerts the team. Lead monitors and approves final RCA.

**Caveat:** High-stress incidents may not be the ideal environment for async agent coordination. Consider whether the interleaved message stream is easier or harder to parse than sequential sub-agent output. Having teammates write findings to a shared file may be more reliable than pure messaging.

### Pattern 2: Documentation Audit and Gap Analysis

**Scenario:** A large codebase has docs that haven't been updated in months. Need to identify: what's missing, what's stale, what's wrong, what's good.

**Why teams:** Auditing docs requires simultaneously reading the code (ground truth) and the existing docs (claimed truth) and cross-referencing them. Teams let each agent own a lens and actively challenge the others' conclusions.

**Team structure (4 agents):**

- **code-reader** (Sonnet): Reads source code, extracts actual behavior and public APIs
- **doc-reader** (Sonnet): Reads existing docs, extracts what is claimed and what is covered
- **gap-finder** (Sonnet): Cross-references both readers, identifies mismatches and staleness
- **priority-ranker** (Opus): Ranks gaps by business/onboarding impact

**Workflow:** Code-reader and doc-reader run in parallel, both feed gap-finder (task dependency). Priority-ranker runs last to produce a ranked sprint backlog.

**Caveat:** Scope each reader to a subset of modules rather than the full codebase to avoid context window exhaustion on large codebases.

### Pattern 3: Multi-Vendor API Migration Planning

**Scenario:** Migrating from one API provider to another (e.g., Twilio to AWS SNS) across multiple services. Needs full planning before any code is touched.

**Why teams:** Four genuinely independent analysis tracks (call site inventory, feature parity, risk assessment, rollback design) that inform each other as findings emerge.

**Team structure (5 agents):**

- **inventory-agent** (Sonnet): Greps codebase for all call sites, categorizes by usage pattern
- **parity-agent** (Sonnet): Compares feature usage vs. target capabilities
- **risk-agent** (Sonnet): Assesses blast radius, test coverage, traffic volume per service
- **rollback-agent** (Sonnet): Designs rollback procedures and feature flag strategy
- **plan-synthesizer** (Opus): Integrates all analyses into a phased migration plan

**Workflow:** Inventory, parity, and risk agents run in parallel. Inventory messages risk-agent with blast radius data. Parity messages rollback-agent with feature gaps. All four feed plan-synthesizer.

**Caveat:** Plan approval mode must be configured per-teammate individually after spawning -- it cannot be set at spawn time via a single instruction. The guide's limitations section documents this constraint.

### Pattern 4: Competitive Intelligence Synthesis

**Scenario:** Product team evaluating whether to build a new feature. Need simultaneous competitor research, user sentiment analysis, and technical feasibility assessment.

**Why teams:** Different research domains that must challenge each other. The technical feasibility agent may find a feature users want is very hard to build -- that tension must be surfaced, not hidden in sequential summaries.

**Team structure (4 agents):**

- **competitor-analyst** (Sonnet): Competitor products, feature sets, pricing, positioning
- **user-voice-agent** (Sonnet): User sentiment from forums, review sites, social media
- **tech-feasibility-agent** (Sonnet): Technical complexity, codebase readiness, build vs. buy
- **devil's-advocate** (Opus): Constructs the strongest case AGAINST building the feature

**Workflow:** Three researchers run in parallel, cross-pollinating findings. Devil's advocate task is blocked until all three complete (task dependency), then synthesizes 5 specific objections with evidence.

**Caveat:** Multiple agents hitting the same external MCP tools (Firecrawl, WebSearch) simultaneously can trigger rate limiting or unexpected cost accumulation. Stagger API-heavy agents or assign different MCP tools per agent. Also: if a researcher fails to self-mark their task complete, the devil's advocate task never unblocks -- use a TaskCompleted hook or manual nudge as mitigation.

### Pattern 5: Onboarding Content Creation Pipeline

**Scenario:** Fast-growing team needs structured onboarding content (architecture overview, getting started tutorial, common gotchas guide) that is internally consistent and accurate to the actual codebase.

**Why teams:** Content creators need to know what the others are writing in progress to achieve real-time consistency. Gotchas reveal how the architecture actually works vs. how it's documented.

**Team structure (5 agents):**

- **codebase-archaeologist** (Sonnet): Reads source code, extracts architectural patterns. Read-only.
- **gotchas-hunter** (Sonnet): Reads git history, PR comments, CLAUDE.md for lessons learned
- **tutorial-writer** (Sonnet): Writes "getting started" tutorial from new engineer perspective
- **architecture-writer** (Sonnet): Writes architecture overview targeting week-2 engineers
- **consistency-checker** (Opus): Reads all documents, checks for contradictions and gaps

**Workflow:** Archaeologist runs first; three writers have tasks blocked pending archaeologist completion. Writers run in parallel, messaging each other for consistency. Consistency-checker unblocks when all three complete, then messages each writer with revision requests.

**Caveat:** Task unblocking is handled by the task dependency system when a blocking task is marked complete -- NOT by TeammateIdle hooks. TeammateIdle keeps an idling teammate working; it does not unblock dependent tasks. Use direct messages (not broadcast) when the archaeologist needs to share findings with individual writers.

---

## 20. Gaps and Recommendations

> Issues identified through cross-referencing the reference guide against actual system behavior and codebase state. Organized by priority.

### Critical Gaps (Affect Correctness)

1. **Mid-task shutdown leaves task state undefined.** If a teammate is shut down while a task is "in progress," the guide never addresses what happens to the task. It could remain stuck as "in progress," blocking all dependent tasks and deadlocking the workflow. Section 9 needs to document this behavior and provide a recovery path.

2. **TeammateIdle hook is commonly misunderstood.** The hook keeps an idling teammate working -- it does NOT unblock dependent tasks. That is the task completion system's job. The guide should add a clarifying note in Section 8 to prevent users from building broken workflows that rely on TeammateIdle for task dependency management.

3. **File conflicts are silent.** Two teammates writing the same file results in silent last-write-wins with no merge detection or warning. The guide says "avoid file conflicts" but doesn't state the consequence. Users won't discover overwrite damage until after the fact. Section 11 should state this explicitly.

### High-Priority Gaps (Affect Usability)

4. **No guidance on changing per-teammate permissions post-spawn.** The constraint is documented in Section 13, but the actual method to change permissions after spawning is never explained. Users know they can't set permissions at spawn time but don't know how to do it after.

5. **Orphaned teammate behavior when lead session crashes.** Section 9 covers graceful shutdown only. If the lead terminal crashes, the behavior of in-process teammates is undocumented. Do they exit? Persist? Become unmanageable?

6. **Session crash = data loss for all in-flight teammate work.** No session resumption means all in-progress work is lost. The guide notes the limitation but doesn't frame it as a data loss risk or recommend mitigation (e.g., having teammates checkpoint findings to files periodically).

7. **Permission prompt deadlock risk.** A teammate hitting an unexpected permission prompt blocks indefinitely until the lead responds. In unattended runs, one stuck teammate stalls all dependent tasks. Pre-approving permissions should be framed as a reliability requirement in Section 11, not just a convenience suggestion.

### Medium-Priority Gaps (Affect Completeness)

8. **`members` array JSON schema undocumented.** Section 3 mentions teammates can read the team config to discover peers, but the actual JSON key names are never shown. Blocks programmatic peer discovery.

9. **Task list file format undocumented.** Storage path is given (`~/.claude/tasks/{team-name}/`) but the format is not. Blocks anyone building meaningful TaskCompleted hooks that need to inspect task content.

10. **External API rate limits from parallel agents.** Completely absent from the guide. Multiple teammates hitting the same MCP tool simultaneously can trigger rate limiting or compound costs. Relevant to any team using Firecrawl, WebSearch, Perplexity, or similar MCP tools.

11. **`effort` field guidance is too thin.** Section 16 lists `effort` (low/medium/high/max, Opus 4.6 only) with no guidance on when to use each level or the cost/quality tradeoff.

12. **`auto` display mode may not detect iTerm2.** Section 5 implies `auto` only detects tmux for split pane activation. Whether iTerm2 is also auto-detected is ambiguous.

13. **"Experimental" status carries no stated stability expectations.** The feature is gated behind an env var but "experimental" is never defined. Can the API change without notice? Is it appropriate for production use?

### Structural Recommendations

14. **Move key constraints earlier.** Three constraints directly affect whether teams are the right choice: no session resumption, one team per session, permissions only changeable post-spawn. Add a compact "Key Constraints" callout near Section 2, before users make architecture decisions.

15. **Expand the Quick Decision Framework.** Add a "File conflict risk" row (zero for single session, low for sub-agents, high for teams) -- one of the most practically important differentiators.

16. **Broadcast cost should be concrete.** "Costs scale with team size" is too vague. State: a broadcast to N teammates triggers N separate message deliveries.
