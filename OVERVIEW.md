# Dispatch

Open Dispatch from the sidebar or Command Center. The inbox puts risky or ambiguous decisions first. Search across projects, add a task, assign it, or mark it handled. Handling a row only updates Dispatch.

## Project access

The PR attention project reads Patch’s saved reports from ~/automations/pr-attention. Refresh rereads the report without starting a scan. A changed PR head or updated thread returns to the inbox. The run strip covers the latest 14 logged runs. A missing report keeps the last good data and shows a warning.

The pi-rust project covers ~/automations/pi-rust-lead, ~/workspace/pi-rust and ~/workspace/pi-rust-extensions. It includes matching Patch entries and project tasks. Dispatch does not change the lead’s locks, schedules or reports.

Add other projects with an existing absolute folder inside your workspace. Folders cannot overlap. Tool-capable agents get dispatch_list and dispatch_update when opened inside a configured project. They can claim, report and finish work or ask for a decision. A newly added folder takes effect on the next agent session open. Agent scope limits these tools, not an agent’s existing file permissions.

## Handoffs

Assignment queues a message for a connected project agent or starts a new Codex agent using GPT-6.3 Astra at XHigh in auto mode. New work requires a configured provider. The agent receives an item ID and reads its project’s task data. Reassigning a row does not stop an already running agent. Saving a note keeps a question open. Use Reply & assign to send your answer.

New PR attention agents work in the plugin’s reviews folder, outside Patch’s checkout. New pi-rust agents use a development checkout, never the scheduled lead folder.

Paseo 0.21.6 or later is required. The daemon saves projects and work history in plugin-data/paseo-dispatch/board.json under its home. The dashboard shows all configured projects to people with access to that host. Dispatch does not call GitHub or alter Patch’s files.
