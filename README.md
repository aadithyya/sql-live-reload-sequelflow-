# SequelFlow

A live-reloading SQL sandbox for fast, safe, and editable database development in VS Code.

## Features

- **Live SQL Preview**: See query results update in real-time as you type
- **Safe Sandbox Environment**: Experiment with SQL without affecting your actual database  
- **Transaction Control**: Commit changes when ready or rollback to start fresh
- **Smart Error Handling**: Get helpful error messages with context
- **Performance Optimized**: Efficient incremental execution with intelligent debouncing

## Getting Started

1. Open any `.sql` file in VS Code
2. Press `Ctrl+Shift+S` (Windows/Linux) or `Cmd+Shift+S` (Mac) to start SequelFlow
3. Start writing SQL - see live results in the preview panel
4. Use `Ctrl+Enter` / `Cmd+Enter` to commit changes
5. Use the rollback button to reset your sandbox

## Commands

| Command | Shortcut | Description |
|---------|----------|-------------|
| Start SequelFlow Live Preview | `Ctrl+Shift+S` / `Cmd+Shift+S` | Launch the live SQL preview |
| Commit SQL Changes | `Ctrl+Enter` / `Cmd+Enter` | Save changes to database |
| Rollback SQL Changes | - | Reset sandbox to clean state |

## Requirements

- VS Code 1.74.0 or higher
- SQLite3 support (automatically included)

## How It Works

SequelFlow creates an in-memory SQLite database where you can safely experiment with SQL. When you're satisfied with your changes, commit them to create a persistent database file. If something goes wrong, simply rollback to start fresh.

## Release Notes

### 0.0.1

Initial release of SequelFlow with core live preview functionality.

---

**Enjoy safe SQL development!** 🚀
