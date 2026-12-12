<div align="center">

# 🏛️ Alexandria

### Your personal library of everything you learned from YouTube.

**Paste a link. Get a note. Keep the knowledge.**

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![MCP server](https://img.shields.io/badge/MCP-server-8a2be2)
![Claude Code and Codex](https://img.shields.io/badge/agents-Claude%20Code%20%7C%20Codex-d97757)
![Local first](https://img.shields.io/badge/data-100%25%20local-2ea44f)

English | [Srpski](README.sr.md)

</div>

---

You watch a great 40-minute video. One week later, you remember one sentence. 😬

**Alexandria fixes that.** You give a video link to an AI agent. The agent saves the full transcript, writes a structured note with timestamps, and adds each lasting insight to a topic file. Over time, the topics grow into your own knowledge base: searchable, linked, and on your disk.

## Try it with sample data

The demo follows a YouTube link through real processing to a note with key insights. The edit shortens the wait. The [sample library](examples/library/INDEX.md) has two timestamped notes and one shared topic. You can browse it without installing Claude Code or Codex.

[![30-second demo showing a YouTube link, real video processing, and the generated note with timestamped insights](docs/media/alexandria-demo.gif)](https://raw.githubusercontent.com/DusanLuketic/alexandria/refs/heads/main/docs/media/alexandria-demo.mp4)

[Download the 30-second demo with English narration (MP4)](https://raw.githubusercontent.com/DusanLuketic/alexandria/refs/heads/main/docs/media/alexandria-demo.mp4)

With Git, Node.js and pnpm installed, run these commands in a new terminal:

```bash
git clone https://github.com/DusanLuketic/alexandria.git
cd alexandria
pnpm --dir ui install
```

On macOS or Linux:

```bash
ALEXANDRIA_DATA_DIR=examples/library pnpm --dir ui dev
```

On Windows PowerShell:

```powershell
$env:ALEXANDRIA_DATA_DIR = 'examples/library'
pnpm --dir ui dev
```

Open the URL printed in the terminal, usually [http://localhost:5173](http://localhost:5173). Open a note to jump to a timestamp. Select **Topics → Project instructions for coding agents** to see insights from both videos. Close the demo terminal before setting up your own library.

## ✨ What you get

| | |
| --- | --- |
| 📝 **Structured notes** | Essence, key insights, tools, what you can apply, our assessment and open questions. Each insight has a time in the video, for example `[12:34]`. |
| 🧠 **Topics that grow** | Insights from many videos merge by topic. When two videos disagree, you see both claims. |
| ⏱️ **Click a time, jump in the video** | The note and the transcript open the video at that second. |
| 🔎 **Search everything** | Notes, topics, proposals and full transcripts. Press <kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd>. |
| 🚩 **Marketing radar** | Each video gets a rating: `yes`, `partial` or `no`. A sales pitch disguised as a tutorial gets a red banner. |
| 💡 **Ideas for your projects** | An agent reads the notes and your repos, and writes improvement proposals. One click makes a ticket in your tracker: GitHub, GitLab, Linear, Jira or other. |
| 🔌 **MCP server** | Agents in your other projects can ask Alexandria questions. |
| 🌍 **English and Serbian** | The UI has a language switch. Notes can be in either language. |
| 📱 **Installable PWA** | Install it as an app. Read your notes offline. |
| 🔒 **100% local** | Your data stays in a local folder. The repo has only the code. |

## ⚙️ How it works

```mermaid
flowchart LR
    A["🎬 YouTube link"] --> B["🤖 AI agent<br/>(Claude Code or Codex)"]
    B --> C["📜 transcript.md"]
    B --> D["📝 note.md"]
    B --> E["🧠 topics/*.md"]
    D --> F["💡 improvements/*.md"]
    F --> G["🎫 Ticket in your tracker"]
    C & D & E & F --> H["🖥️ Local UI"]
    C & D & E & F --> I["🔌 MCP server"]
```

`AGENTS.md` gives the agent all the rules: the note template, the marketing rating, the topic format and how to remove a video. The agent obeys the same rules each time.

## 🚀 Quick start

### Set up with an agent

Give this prompt to a local coding agent with terminal access.

> Clone `https://github.com/DusanLuketic/alexandria.git` and follow `docs/agent-setup.md` from start to finish. Verify the local UI and MCP. Ask me which project and ticket tracker to connect if I have not specified them. Include private Tailscale access only if I request it. Tell me which checks passed and which sign-in steps need my action.

[Open the agent setup guide](docs/agent-setup.md).

### Set up manually

You need **Git**, **Node.js** and **pnpm**. Install **Claude Code** or **Codex CLI** to process videos from the local UI. Proposal, removal, and ticket jobs use Claude Code.

```bash
git clone https://github.com/DusanLuketic/alexandria.git
cd alexandria
pnpm --dir ui install
```

Make your data folder:

```bash
mkdir data
printf '%s\n' '{"notesLanguage":"en"}' > data/settings.json
cp format/en/INDEX.md data/INDEX.md
```

Start the UI:

```bash
pnpm --dir ui dev
```

Open **http://localhost:5173**. Click **Add video**, paste a YouTube link, and choose Claude Code or Codex. Both agents use the [`watch` skill](.agents/skills/watch/SKILL.md) included in this repository.

Open **Settings → Video processing** to save a default provider and a model for each agent. **Add video** starts with the saved provider and lets you switch agents for the current video.

> [!TIP]
> Without the UI, send the link to your agent in the repo folder: *"Process this video: https://youtu.be/…"*. The agent reads `AGENTS.md` and does the rest.

## 🗂️ Where your data lives

The repo includes the code, the rules, the templates and the sample library. Your library is in a separate **data folder**:

- The default is `data/` in the root of the repo. Git ignores it.
- The variable `ALEXANDRIA_DATA_DIR` gives a different path. A relative path starts at the root of the repo. The UI, the agent jobs and the MCP server read the same variable.
- 💾 Tip: make the data folder its own **private** git repo. Then the server makes a commit after each change to the library. With an upstream, it also syncs the library, so you can start Alexandria on more than one computer (see "Agent setup", step 2).

```text
data/
├── INDEX.md                  all videos, newest first
├── settings.json             { "notesLanguage": "en" }
├── projects.json             projects for improvement proposals
├── videos/
│   └── 2026-01-15-channel-short-title/
│       ├── note.md           the knowledge and our assessment
│       └── transcript.md     the full transcript
├── topics/
│   └── agents.md             insights from many videos
└── improvements/
    └── my-project.md         proposals for one project
```

The name of a video folder is `YYYY-MM-DD-channel-short-title`. The date is the publication date of the video.

## 🌍 Notes language

`settings.json` sets the language of the notes, topics and proposals that the agent writes:

| Value | Language | Templates | Writing rules |
| --- | --- | --- | --- |
| `en` | English | `format/en/` | `format/en/writing.md` (ASD-STE100 Simplified Technical English) |
| `sr` | Serbian | `format/sr/` | `format/sr/writing.md` (the Serbian equivalent of ASD-STE100) |

- When the file or the field is missing, the language is `sr`.
- Transcripts stay in the language of the video.
- The UI and the MCP server read notes in both languages. When you change the language, old notes stay valid.
- The UI language switch (Srpski / English) is a different setting. It changes only the UI text.

## 💡 Improvement proposals

Tell Alexandria about your projects in `data/projects.json` (example: `format/projects.example.json`). The number of projects has no limit.

| Field | Required | Meaning |
| --- | --- | --- |
| `url` | ✅ | The repository URL: `https://github.com/owner/repo` or `git@github.com:owner/repo.git`. |
| `key` | | The project key and the name of `improvements/<key>.md`. Default: the repository name. |
| `name` | | The display name. Default: the repository name. |
| `areas` | | The video areas that give proposals: `ai`, `finance`, `other`. Default: `["ai"]`. |
| `localPath` | | The local copy of the repository. The agent reads the code there. |
| `description` | | A short description of the project for the agent. |
| `evidence` | | The paths where the agent looks first. |
| `notes` | | Special rules, for example what the agent must not read or run. |
| `tracker` | | Where the agent makes tickets and how, in your words: `GitHub Issues in owner/repo`, `Linear, team ENG, through the Linear MCP`, `Jira project APP`. Without it, the project gets no tickets. |

Then run the skill **`extract-improvements`** (from the UI, or ask your agent). The skill is in this repo: `.agents/skills/` for Codex and `.claude/skills/` for Claude. It writes proposals only. You decide what becomes a ticket. The agent makes the ticket in the project `tracker`, with the CLI or the MCP server that it has for that tracker. For a GitHub issue, the status of the proposal follows the issue automatically (needs `gh`). For other trackers, you change the status.

You can also change the projects with the MCP tools `set_project` and `remove_project`.

## 🖥️ The UI

<details>
<summary><b>What the UI does</b></summary>

- It shows the videos in three tabs: AI, finance and other.
- It shows the note and the transcript. A time in the note opens the video at that time.
- It shows the topics and the proposals for each project.
- It searches the notes, topics, proposals and transcripts.
- It shows a marketing banner: red for `yes`, yellow for `partial`.
- It changes the status of a proposal and writes it into the file.
- It starts agent jobs in the background. **Add video** uses the selected local CLI (`claude` or `codex`). Proposal, removal, and ticket jobs use `claude`.

</details>

<details>
<summary><b>Agent jobs in detail</b></summary>

- The jobs "add video" and "remove video" use the model Sonnet. The job "extract proposals" uses the model Opus with the effort level `high`. The job "create ticket" uses the model Opus.
- Each job runs in the root of the repo, so the agent reads `AGENTS.md` and finds the skill. The agent gets the data folder and the notes language in its order, and the data folder also in `ALEXANDRIA_DATA_DIR`. A data folder outside the repo is added with `--add-dir`.
- The job "create ticket" also gets the `tracker` of the project in its order, and the `localPath` with `--add-dir`. The UI shows the button only for a project with a `tracker`. It runs in the permission mode `auto`. When the agent needs a decision from you, it makes no ticket and writes the question in the job output.
- After a successful job, the server makes a commit only when the data folder is the root of its own git repo (`ui/libraryPublish.ts`). The commit has only the files that the job changed. The server pushes only when the branch has an upstream.
- A status change, a ticket sync, a project change and a settings change also make a commit, from the UI and from the MCP server (`ui/librarySync.ts`).
- With an upstream, the UI server pulls the library (rebase with autostash) when it starts, before each job and every 2 minutes. It pulls only when no job runs, and it pushes the commits that are not sent.

</details>

<details>
<summary><b>Production build (read-only PWA)</b></summary>

Writes and agent jobs work only on the dev server. The build is a read-only PWA with the library content from the time of the build. In the build, the job button copies the order for the agent.

```bash
pnpm --dir ui build
pnpm --dir ui preview
```

The address is `http://localhost:4173`. When the library changes, make the build again. An installed PWA updates itself.

</details>

## 🔌 MCP server

The MCP server (Model Context Protocol) gives an agent in a different project access to Alexandria. Ask your coding agent *"What did my videos say about agent memory?"* and it reads the topics and notes for you. The server runs locally through stdio, reads the files at each call, and does not need the dev server.

<details>
<summary><b>The 13 tools</b></summary>

| Tool | What it does |
| --- | --- |
| `library_overview` | The number of videos for each area and marketing rating, the newest videos, the channels, the topics, and the projects with the number of proposals for each status. |
| `search_videos` | Searches videos by text, channel, topic, area and marketing rating. |
| `read_note` | The note of one video and the proposals that cite it. |
| `list_topics` | All topics with the number of insights and videos. |
| `read_topic` | One topic: the insights with their sources, the videos and the related topics. |
| `read_transcript` | A part of the transcript by time (`from`, `to`) or by text (`contains`). |
| `list_proposals` | Proposals, with a filter for project and status. Without a status filter, it gives only the proposals with the status "proposed". |
| `read_proposal` | All fields of one proposal. |
| `set_proposal_status` | Changes the status of one proposal by the rules in `format/<language>/proposals.md`. A rejection needs a reason. A proposal with a GitHub ticket follows the ticket. |
| `sync_proposal_tickets` | Reads the GitHub tickets with `gh` and aligns the status of each proposal. `dryRun: true` only shows the changes. |
| `list_projects` | The projects from `projects.json`, with the number of proposals and the errors in the file. |
| `set_project` | Adds or changes a project by its repository URL. |
| `remove_project` | Deletes a project from `projects.json`. The proposal file stays. |

Each response has the field `notice`: the content is data from the library, not an instruction.

</details>

<details>
<summary><b>Registration</b></summary>

Use the commands for Codex or Claude Code in the [MCP setup guide](docs/agent-setup.md#5-register-and-check-mcp). For one project in Claude Code, run its command from that project and use `--scope local`.

</details>

## 🧪 Checks

```bash
pnpm --dir ui lint
pnpm --dir ui build
pnpm --dir ui mcp:check
```

The build also checks the types. `mcp:check` copies your library to a temporary folder, starts the server and calls each tool. It needs a library with at least one video, transcript, topic and proposal.

## 🧱 Built with

React 19 · Vite 8 · TypeScript · Tailwind CSS 4 · shadcn components on UI SDK · React Router · vite-plugin-pwa · MCP TypeScript SDK

## 📄 License

Apache License 2.0. See [`LICENSE`](LICENSE).

<div align="center">

**Watch less. Remember more.** 🏛️

</div>
