# Set up Alexandria

Run each requested step on the computer that will host Alexandria. Use the user's existing checkout and library if available. Report the steps that need a sign-in or administrator action and continue with independent checks.

## 1. Clone and install

Check `git --version`, `node --version` and `pnpm --version`. Use Node.js 24 and install missing tools with the system's package manager. From the user's chosen parent folder, run the commands below. Replace `<repository-url>` with the public clone URL from the README.

```bash
git clone "<repository-url>" alexandria
cd alexandria
pnpm --dir ui install --frozen-lockfile
```

For an existing checkout, verify its repository URL and run the install in that checkout. Continue when the install exits successfully.

## 2. Set up the library

Use `data/` in the repository by default. If the user gave another folder, set `ALEXANDRIA_DATA_DIR` to its absolute path in the process environment before starting the UI or running the agent. Pass the same path to the MCP client in step 5.

Create the data folder if necessary. For a fresh library, use `format/settings.example.json` to create `settings.json`. Set `notesLanguage` to `sr` or `en` if the user selected a language. Copy the matching `format/<language>/INDEX.md` if the library has no index. Preserve existing library files. Keep the library out of the source repository's commits.

### Use the library on more than one computer

If the user wants the same library on more than one computer, make the data folder the root of its own private git repo with an upstream. Each computer has its own clone of that repo. The UI server then pulls and pushes the library by itself (README, "Agent jobs in detail").

1. On the first computer, run `git init` in the data folder. Create a private remote repository and push the `main` branch with `git push -u origin main`. Do not use the public Alexandria repository.
2. In the data folder, add a `.gitattributes` file with these lines, so that two computers can add rows and insights at the same time and keep the same line endings:

   ```text
   * text=auto eol=lf
   INDEX.md merge=union
   topics/*.md merge=union
   ```

3. On each other computer, clone the private repository and set `ALEXANDRIA_DATA_DIR` to the clone, or clone it into `data/` of the checkout.
4. Keep the `localPath` values in `projects.json` correct on each computer. Put the project checkouts at the same paths on all computers, because all computers share one `projects.json`.

When a pull fails, the server writes a warning in its terminal and tries again later. Resolve the problem in the data folder with git.

## 3. Start and check the UI

For **Add video**, verify the selected CLI in the environment that starts the UI. For Claude Code, run `claude --version` and `claude auth status`. For Codex, run `codex --version` and `codex login status`. On Windows, the UI supports `claude.exe`, `codex.exe`, and the official Codex npm installation on `PATH`. If a CLI requests sign-in, have the user complete `claude auth login` or `codex login`. Record only the outcome of sign-in checks. Proposal, removal, and ticket jobs use Claude Code.

In the local UI, open **Settings → Video processing**. Select a provider and a model, then save. Alexandria keeps the default provider and the model for each agent in the library's `settings.json`. The **Add video** dialog can switch providers for a single job.

When you choose the agent default model for Codex, Alexandria uses `ALEXANDRIA_CODEX_MODEL` from the UI process when it is set. Otherwise Codex uses its CLI configuration. Choose a model available to the installed CLI and signed-in account.

Both agents use the repository's [`watch` skill](../.agents/skills/watch/SKILL.md). Check `yt-dlp --version` and `ffmpeg -version` in the selected agent's shell. On Windows, make sure those tools also run within the Codex workspace sandbox if you select Codex. For videos without original-language captions, check that local Whisper is available with `whisper --help`.

A user with Codex can also give video or proposal orders to Codex directly from the Alexandria checkout. Read the [repository rules](../AGENTS.md) for those orders.

```bash
pnpm --dir ui dev --host 127.0.0.1
```

Open `http://127.0.0.1:5173` and confirm that the library or its empty state loads. If the port is busy, check whether it is already serving this checkout. To start a separate instance, pass `--port <free-port>` and use that port in all UI checks. Leave the server running for the user. If the user supplied a video to add, confirm that the job created a note, a transcript and an index entry.

## 4. Connect a project and its ticket tracker

For each requested project, add or update its entry in the library's `projects.json`. Use [the example](../format/projects.example.json) and [the project fields](../README.md#-improvement-proposals). Keep the repository URL, local source path, video areas and ticket destination specific to that project. Merge with existing entries. Confirm that any specified `localPath` points to the project's checkout and that the key matches its existing proposal file.

- For GitHub Issues, set `tracker` to a value such as `GitHub Issues in owner/project`. Check `gh auth status` and `gh issue list --repo OWNER/REPO --limit 1` from the environment that runs the ticket job. Use `gh` for GitHub issue status sync as well.
- For Linear, Jira, GitLab or another tracker, put the real team or project and the intended CLI or MCP server in `tracker`. Check that the agent that will create tickets can list or read tickets in that destination. For a UI job, check the local Claude Code environment. For a copied order, check the agent that will receive it.
- If the user wants proposals only, omit `tracker`. If an eligible proposal already exists for a project with a tracker, confirm that it shows **Create ticket**. Wait for a separate request before creating a real ticket. The proposal status follows GitHub Issues automatically. Update the status for other trackers in Alexandria.

## 5. Register and check MCP

Register `alexandria` in the user's local agent client. Use absolute paths so it works from other projects. Replace `<data>` with the absolute library path and `<repo>` with the absolute checkout path. Run this from the checkout to get the value for `<loader-url>` on your OS.

```bash
node -e "console.log(require('node:url').pathToFileURL(require('node:path').resolve('ui/node_modules/tsx/dist/loader.mjs')).href)"
```

Use the command for the requested client. If `alexandria` is already registered, check its command, arguments and library path before you change it.

```bash
codex mcp add alexandria --env "ALEXANDRIA_DATA_DIR=<data>" -- node --import "<loader-url>" "<repo>/ui/mcp/server.ts"
claude mcp add --scope user alexandria --env "ALEXANDRIA_DATA_DIR=<data>" -- node --import "<loader-url>" "<repo>/ui/mcp/server.ts"
```

The registration commands use the local stdio transport. [Codex MCP documentation](https://learn.chatgpt.com/docs/extend/mcp?surface=cli#configure-with-the-cli) · [Claude Code MCP documentation](https://code.claude.com/docs/en/mcp#option-3-add-a-local-stdio-server)

Open a new agent session from a different project. Call `library_overview` and `list_projects` through `alexandria`. Confirm that they return the expected library and projects. Empty results are valid for a fresh library. If it already contains a video with a transcript, a topic and a proposal, also run `pnpm --dir ui mcp:check` with the same data path.

## 6. Enable private access with Tailscale (optional)

If the user requests remote access, use Tailscale Serve for the UI. Install Tailscale on the host and the client device. Have the user sign in to the same private Tailscale network on both devices. Keep the UI bound to `127.0.0.1` as in step 3. Check `tailscale serve status` first. If `8443` is in use by another service, choose a free HTTPS port.

```bash
tailscale serve --bg --https=8443 http://127.0.0.1:5173
tailscale serve status
```

Use the actual local UI port if it differs from `5173`. If Tailscale prompts for HTTPS setup, have the user or tailnet administrator complete it. Confirm that Serve reports tailnet-only access and that the tailnet policy limits access to the intended users.

On a second authorized device, open the HTTPS address from `tailscale serve status`. Confirm that the same library loads. Use a device signed in as a user to verify requested actions that write to the library. Alexandria requires a Tailscale user identity for those actions. [Tailscale Serve documentation](https://tailscale.com/docs/features/tailscale-serve) · [Serve command reference](https://tailscale.com/docs/reference/tailscale-cli/serve)

Keep account names, auth keys, sign-in codes and the generated tailnet address out of shared examples and commits. Keep the MCP server on local stdio. To remove this mapping, use the same HTTPS port in `tailscale serve --bg --https=8443 off`.

## 7. Report the result

Report the checkout and library locations privately to the user. Give the local UI URL, the MCP calls you verified and the result of the tracker check. If Tailscale was requested, report whether a second device opened the UI. Name any incomplete step and the specific action that remains.
