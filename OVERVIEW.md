# Dispatch

Open Dispatch from the sidebar or Command Center. The inbox puts risky or ambiguous decisions first. Search across projects, add a task, assign it, or mark it handled. Mark handled (Done on small phones) only updates Dispatch.

All shows every project. The project tabs below the header filter Inbox, Tasks, Activity and search. Select Project settings or More to find or pin a project. Adaptive tightens spacing before showing More. Scroll keeps All fixed while projects scroll. More keeps full gaps. Stack wraps projects onto extra rows. Dispatch saves the selection, pins and separate phone and desktop layouts on this device.

## Project access

The PR attention project reads Patch’s saved reports from ~/automations/pr-attention. Refresh rereads the report without starting a scan. A changed PR head or updated thread returns to the inbox. Select the Patch avatar to see the latest 14 logged runs and refresh. A missing report keeps the last good data and shows a warning.

The pi-rust project covers ~/automations/pi-rust-lead, ~/workspace/pi-rust and ~/workspace/pi-rust-extensions. It includes matching Patch entries and project tasks. Dispatch does not change the lead’s locks, schedules or reports.

Add other projects with an existing absolute folder inside your workspace. Folders cannot overlap. Open **Project settings → Project access** and select a project. New folders start Disabled. Built-in projects and existing folders on boards that predate access controls keep their original Full access. Upgrading preserves saved restrictions, the global switch and each project’s sharing choices. Upgrading does not authorize a phone or turn on sharing.

- **Full** allows both `dispatch_list` and `dispatch_update`.
- **Read only** allows `dispatch_list`.
- **Restricted** lets you select individual operations, including task and project icons.
- **Disabled** removes both tools.

Turn off **Enable Dispatch agent tools** to stop Dispatch tools and assignments everywhere. Restrictions apply to the next call even in open sessions. Reopen agents to refresh their tools and instructions. These controls do not change agent file permissions.

## Switchboard inbox

Under **Project access**, turn on **Publish snapshots** to share a project’s tasks, decisions, links and up to five recent history entries. Match its project ID in Switchboard to relay snapshots to authorized devices. **Accept owner actions** separately permits marking items handled and answering decisions. An answer saves the note and returns the item to Tasks without contacting an agent. Turning off snapshots also turns off actions. Both options start off.

## Private phone access

Use the [phone setup guide](https://github.com/yannelli/paseo-switchboard-hub/blob/main/README.md#install-dispatch-on-a-phone). Upgrade the hub first, then install both plugins on the board daemon. Open `/dispatch/` on the hub’s HTTPS origin, install the app and sign in with the master passkey. In strict mode approve the Dispatch browser in **Manage hub**. In **Project settings → Phone access**, enter the phone fingerprint, select projects and choose **Authorize phone**. This replaces any previous phone. The phone can read and edit those projects, including history. Compare the host fingerprint with **Switchboard → Network → Host fingerprint** before connecting. Use **Revoke phone** to stop sharing. Allow all does not authorize a phone.

**Allow existing agent assignments** starts off. It requires an already connected agent with both tools, the global switch on, and **List tasks** and **Complete** allowed in that project. Disabling tools blocks further assignments without taking away the phone’s board access. A phone cannot launch agents or change permissions.

Phone access and Switchboard inbox sharing are independent. Changing one never grants or revokes the other. Under `plugin-data/paseo-dispatch`, the phone grant and short-lived sync files live in `phone/`. Project settings live in `board.json` and inbox exports in `switchboard/`.

## Icons

Select Project settings beside the project filters, then Project icons. Automatic uses Paseo’s icon for a matching project folder on this host, including favicons and logos found in the checkout. Dispatch does not fetch websites or GitHub images. Upload an SVG, PNG, JPEG, WebP, GIF or AVIF up to 8 MB. Dispatch fits the image inside a transparent 96 × 96 square without cropping and saves only the PNG preview. You can also choose a preset or enter a custom SVG path and hex color. Saving Automatic clears any override and agent fallback.

Add task → Category and priority sets optional labels. High priority sorts first within each group. Risk decisions still come first. Search accepts categories, priorities and types.

Agents use dispatch_update with category and priority. On add, kind can be todo or message. The workflow supplies status icons. Use icon: `{"preset":"bug"}` or `{"path":"M3 12 L12 3 L21 12 L12 21 Z","color":"#3979CD"}` for custom artwork. Paths use absolute M L H V Q C Z commands on a 24×24 grid. The project_icon action sets a missing fallback only in the agent’s project. A saved user choice takes precedence.

## Handoffs

Assign queues a message for a connected project agent without changing its settings. New agent lets you review or change the harness, model, effort and permissions before confirming. Dispatch uses the device’s New Agent preferences when available. Otherwise it prefers Pi if available and uses the harness defaults. Pi manages permissions itself. Overrides apply to this assignment only.

Paseo delivers both tools over its own agent transport. On Pi, look up mcp__paseo__dispatch_list and mcp__paseo__dispatch_update through tool_search or codemode. Disabled tools stay disabled. If a session predates the plugin change, reopen it when idle.

The agent receives an item ID and reads its project’s task data. To replace an agent, open Working → select the item → Reassign. Choose an existing project agent by its short ID or start a new one. Confirm to transfer ownership without releasing the item. The previous agent can no longer update it, but its running turn is not stopped. Copying a prompt does not transfer ownership. Saving a note keeps a question open. Use Reply & assign to send your answer.

New PR attention agents work in the plugin’s reviews folder, outside Patch’s checkout. New pi-rust agents use a development checkout, never the scheduled lead folder.

Paseo 0.21.6 or later is required. The daemon saves projects and work history in plugin-data/paseo-dispatch/board.json under its home. The dashboard shows all configured projects to people with access to that host. Dispatch does not call GitHub or alter Patch’s files.
