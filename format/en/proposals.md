# Improvements

Each file in the folder `improvements/` (in the data folder) is a list of proposals for one project. The skill `extract-improvements` writes the proposals, only when the user asks for it. A proposal is not a ticket. The user decides what becomes a ticket.

This format applies when the notes language in `settings.json` is `en`. When it is `sr`, use `format/sr/proposals.md`.

## Files

- One file for each project: `improvements/<key>.md`. The key is the field `key` of the project in `projects.json`.
- The skill creates the file when it runs for the project the first time.
- A new project is a new entry in `projects.json`. Add it by hand or with the MCP tool `set_project`. The entry needs the repository URL. The file format does not change.

## File format

```markdown
# Improvements: <Project name>

## Processed notes

| Video | Processed |
| --- | --- |
| `<video-folder>` | YYYY-MM-DD |

## Proposals

### <Short title>
...
```

- The H1 is `# Improvements: <Project name>`, with the field `name` of the project in `projects.json`.
- The section "Processed notes" is the first section. Each processed video folder has one row with the processing date.
- A default run skips the videos in this table.
- A new row goes to the top of the table. Do not delete or change a row.
- When one run adds many rows, sort them by folder name in descending order (the newest video first). Put the group above the older rows.
- A video is processed also when it gave no proposal.
- The section "Proposals" has one `###` section for each proposal. A new proposal goes to the end.
- When there are no proposals, "Proposals" has only one line: `No proposals yet.` The skill deletes this line when it adds the first proposal.

## Format of one proposal

```markdown
### <Short title: the result, not the topic>

- **Status:** proposed
- **Ticket:** [#123](https://github.com/owner/repo/issues/123)
- **Decision:** YYYY-MM-DD. The reason for the decision, one sentence.
- **Benefit:** high | medium | low. One sentence about why.
- **Cost:** S | M | L
- **Current state:** What the project does today. Evidence:
  - `path/to/file`, section "Name"
- **Proposal:** What we change. Place: `path/to/file-or-folder`.
- **Sources:**
  - [Video title](../videos/<video-folder>/note.md) `[mm:ss]`: the claim of the author.
- **Risk:** What can go wrong. If a claim is unverified, write "unverified" and what to check.
```

Field rules:

- **Title** is unique in the file. Compare proposals by the title and by the place of the change.
- **Status** is one of: `proposed`, `approved`, `rejected`, `done`. The rules are in the section "Status lifecycle".
- **Ticket** is an optional field, directly after `Status`. It is not there until the ticket exists. The agent writes it when it makes the ticket. It is one link. The link text is the number of the GitHub issue, for example `#123`. The ticket is in the GitHub Issues of the project repository. An old link to Linear (`FAB-<n>`, `LAK-<n>`) stays only for a ticket that was not moved to GitHub Issues because it was closed. For a moved ticket, the link goes to its issue.
- **Decision** is an optional field, after `Ticket` (or after `Status` when there is no ticket). It is there only when the status is `rejected` or `done`. It starts with the date of the decision, `YYYY-MM-DD`. For `rejected`, the reason comes after the date: one sentence on one line, at most 300 characters. The UI, the MCP tools and the ticket sync write this field. When a proposal goes back to `proposed` or `approved`, the field is deleted.
- **Benefit** has anchors. `high`: it removes an error or a manual step that repeats in normal work. `medium`: it saves time or tokens, or it makes the result measurable, but the work is possible without it. `low`: the project already has a workaround that covers most cases. A gap without an observed failure is at most `medium`.
- **Cost** includes the full change, with documentation, ADR and tests. `S` is up to half a day, `M` is up to two days, `L` is more, or more than one PR.
- **Current state** has at most three sentences. The evidence is a file path. After the path, you can write a section name, a symbol name or a line number. More evidence goes into sub-items below the field. Do not write a proposal without a path. Absence is valid evidence when the entry says what you searched for and where.
- **Proposal** gives a specific place in the project. "Somewhere in the skills" is not a place.
- **Sources** have a relative link to `note.md` and a time in the video. The link text is the `title` from the frontmatter of the note, without quotation marks around it. One source line can have more than one time, for example `[03:22]`, `[04:14]`. Keep the claim of the author apart from our assessment. Our assessment goes into the field "Risk".
- **Risk** also gives the risk rule of the target project when that rule applies. When the target project has no risk rule, give none.
- When two videos make opposite claims, give both sources in the same proposal.
- An unverified claim stays unverified in the proposal.
- The UI in `ui/` parses these fields. A change to the format needs a change to the parsers in `ui/src/content/proposalBlocks.ts`, `ui/src/content/improvementModel.ts` and `ui/src/content/vocabulary.ts`.

## Status lifecycle

```
proposed ──► approved ──► done
   │            │
   └──────► rejected ◄──┘
```

- `proposed` and `approved` are active statuses. `rejected` and `done` are final statuses.
- Permitted transitions:

| From | To |
| --- | --- |
| `proposed` | `approved`, `rejected`, `done` |
| `approved` | `proposed`, `rejected`, `done` |
| `rejected` | `proposed`, `approved` |
| `done` | `proposed`, `approved` |

- A transition to `rejected` needs a reason in the field `Decision`.
- The user changes the status of a proposal without a ticket: in the UI (the local dev server, `pnpm --dir ui dev`), with the MCP tool `set_proposal_status`, or by hand in the file. The UI and the MCP tool check the transition rules. A manual change in the file does not check them, so do not use it.
- The skill writes `proposed` for a new proposal. When it makes a ticket because the user asked for it, it sets `approved`. The request for a ticket is the approval.
- The status of a proposal with a GitHub ticket follows the ticket. The UI and the MCP tool do not change it by hand. The sync (the button for the ticket sync in the UI, the MCP tool `sync_proposal_tickets`) reads the ticket state with `gh`:

| Ticket state | Proposal status |
| --- | --- |
| open | `approved` |
| closed as completed (`completed`) | `done` |
| closed as `not planned` or `duplicate` | `rejected` |

- The UI does the sync one time when you open the improvements page. The sync does not apply to a ticket that is not a GitHub issue (an old link to Linear). For that ticket, the user changes the status.
- The UI and `list_proposals` without a status filter show only proposals with the status `proposed`. A proposal with a different status is visible under the filter for its status and through the link `?predlog=<id>`.

## Adding to an existing proposal

- A new video that supports an existing proposal adds only a new line to "Sources".
- The extraction does not change the status, does not delete a proposal and does not write over the other fields.
- Only the step "Ticket for a proposal" adds the field `Ticket` and sets `approved`, when the user asks for it.
- If the state of the project changed, the skill does not change the proposal. It writes this in the report to the user.

## Example

```markdown
### Code mode for MCP tools in the project

- **Status:** proposed
- **Benefit:** medium. Fewer tokens when the agent uses many MCP tools.
- **Cost:** M
- **Current state:** The agent loads all MCP tools into the context. Evidence:
  - `.mcp.json`
- **Proposal:** Add a gateway with the tools search and execute. Place: `.mcp.json`.
- **Sources:**
  - [Example video title](../videos/2026-01-15-example-channel-code-mode/note.md) `[08:12]`: a Cloudflare server with 2,600 tools becomes two tools.
- **Risk:** The numbers are unverified. Measure the token use before and after the change.
```

The example is not real. It shows only the shape. Do not copy its content.
