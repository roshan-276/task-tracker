# Task Tracker (Express + SQLite)

Task 03 for UpStartInterns. A frontend and an API connected to a real database. Tasks you add, edit or delete are still there after the server restarts.

## How to run
Requires Node.js 18 or newer.

```
npm install
npm start
```

Open http://localhost:3000. The database file `tasks.db` is created automatically on first run.

To check persistence: add a task, stop the server (Ctrl+C), run `npm start` again, and reload the page. The task is still there.

## Schema
One table, `tasks`:

| Column | Type | Rules |
|--------|------|-------|
| id | INTEGER | Primary key, auto-increment |
| title | TEXT | Required, 1 to 100 characters |
| notes | TEXT | Optional, up to 500 characters, defaults to empty |
| status | TEXT | `todo`, `doing` or `done`, defaults to `todo` |
| priority | TEXT | `low`, `medium` or `high`, defaults to `medium` |
| due_date | TEXT | Optional, format `YYYY-MM-DD` |
| created_at | TEXT | Set by the database when the row is created |

There is an index on `status`.

## API

| Method | Path | What it does | Success | Errors |
|--------|------|--------------|---------|--------|
| GET | /api/tasks | List tasks | 200 | |
| GET | /api/tasks/:id | Get one task | 200 | 404 |
| POST | /api/tasks | Create a task | 201 | 400 |
| PUT | /api/tasks/:id | Update a task | 200 | 400, 404 |
| DELETE | /api/tasks/:id | Delete a task | 204 | 404 |

Errors return JSON like `{"error":"title is required (1 to 100 characters)"}`.

## Decisions
- **SQLite:** a real database with no server to install. The data lives in one file.
- **Validation in two places:** the API checks every field before it is stored (types, lengths, allowed values, real calendar dates). The table also has `CHECK` constraints, so bad data cannot get in even if the API is bypassed.
- **Prepared statements:** all queries use bound parameters, so user input is never added to SQL text.
- **Safe rendering:** the frontend uses `textContent`, so task text can never run as HTML.
- **One HTML file for the frontend:** no build step. Express serves it at `/`.
