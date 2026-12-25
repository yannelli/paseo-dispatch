![Dispatch](cover.jpg)

**Who’s waiting on you?** Dispatch puts questions from your Paseo agents ahead of routine updates. Answer the question and assign the next step from the same inbox.

[Get Dispatch](https://github.com/yannelli/paseo-dispatch/releases/latest/download/paseo-dispatch.zip) · [Agent handoffs](https://github.com/yannelli/paseo-dispatch/blob/main/OVERVIEW.md#handoffs)

## Install Dispatch

Use Paseo 0.21.6 or later. Extract the download to a permanent folder, review the plugin, then open a terminal next to `paseo-plugin.json`. Plugins run with the daemon’s OS permissions.

```sh
paseo plugin add "$PWD"
paseo plugin ls paseo-dispatch
```

Already installed? Back up the registered folder and board, replace the files in that same folder and run `paseo plugin reload paseo-dispatch`. Don’t add a second copy.

Open **Dispatch** in the sidebar or Command Center. [Add a project](../OVERVIEW.md#project-access), then choose which agent tools to allow. The same ZIP supports [private phone access](../OVERVIEW.md#private-phone-access) and [Switchboard inbox sharing](../OVERVIEW.md#switchboard-inbox). Enable each separately.
