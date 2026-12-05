# Features

What the TaskManager UI does.

![TaskManager dashboard](screenshots/dashboard.png)

## Tasks

- **Create, edit and delete** tasks, each with an optional description.
- **Mark a task done or pending** with its checkbox.
- **Live stats:** total, pending and done counts.
- **Filter** by *All*, *Pending* or *Done*, and **search** by title (case-insensitive).
- **Clear completed** removes every done task in one click.
- **Deletes are confirmed** in an in-app dialog, not a browser `confirm()` popup. It works with the keyboard, and
  *Escape* cancels.

![Delete confirmation](screenshots/delete-modal.png)

## Keyboard shortcuts

| Key | Does |
|---|---|
| `n` | Focus the new-task title |
| `/` | Focus search |
| `Esc` | Clear the search, or cancel an edit |

## Look and layout

- **Terminal style:** monospace text, boxed panes with their titles in the border, a powerline status bar, faint
  scanlines and glow. This was PGaas's look before PGaas 0.14.0 moved to the Red Skull design.
- **Responsive:** below 900 px wide, the panes stack.

![Mobile layout](screenshots/mobile.png)

*See also:* [api.md](api.md) for the same actions over HTTP
