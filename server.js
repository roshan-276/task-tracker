const express = require("express");
const path = require("path");
const Database = require("better-sqlite3");

const PORT = process.env.PORT || 3000;
const db = new Database(process.env.DB_FILE || path.join(__dirname, "tasks.db"));
db.pragma("journal_mode = WAL");

// ---- Schema -------------------------------------------------------------
// The database enforces the same rules as the API, as a second line of defence.
db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 100),
    notes      TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 500),
    status     TEXT NOT NULL DEFAULT 'todo'   CHECK (status IN ('todo','doing','done')),
    priority   TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high')),
    due_date   TEXT CHECK (due_date IS NULL OR due_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
`);

const listAll = db.prepare(
  "SELECT * FROM tasks ORDER BY status = 'done', due_date IS NULL, due_date, id"
);
const getOne = db.prepare("SELECT * FROM tasks WHERE id = ?");
const insert = db.prepare(
  "INSERT INTO tasks (title, notes, status, priority, due_date) VALUES (@title, @notes, @status, @priority, @due_date)"
);
const update = db.prepare(
  "UPDATE tasks SET title=@title, notes=@notes, status=@status, priority=@priority, due_date=@due_date WHERE id=@id"
);
const remove = db.prepare("DELETE FROM tasks WHERE id = ?");

// ---- Validation ---------------------------------------------------------
const STATUSES = ["todo", "doing", "done"];
const PRIORITIES = ["low", "medium", "high"];

function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

// Returns { error } or { value } with cleaned fields
function validate(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title || title.length > 100) return { error: "title is required (1 to 100 characters)" };

  const notes = body.notes === undefined || body.notes === null ? "" : body.notes;
  if (typeof notes !== "string" || notes.length > 500) return { error: "notes must be text of 500 characters or fewer" };

  const status = body.status === undefined ? "todo" : body.status;
  if (!STATUSES.includes(status)) return { error: "status must be one of: " + STATUSES.join(", ") };

  const priority = body.priority === undefined ? "medium" : body.priority;
  if (!PRIORITIES.includes(priority)) return { error: "priority must be one of: " + PRIORITIES.join(", ") };

  let due_date = body.due_date === undefined || body.due_date === "" ? null : body.due_date;
  if (due_date !== null && (typeof due_date !== "string" || !isRealDate(due_date))) {
    return { error: "due_date must be a real date in YYYY-MM-DD format" };
  }
  return { value: { title, notes: notes.trim(), status, priority, due_date } };
}

// ---- App ----------------------------------------------------------------
const app = express();
app.use(express.json());

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

app.get("/api/tasks", (req, res) => res.json(listAll.all()));

app.get("/api/tasks/:id", (req, res) => {
  const task = getOne.get(Number(req.params.id));
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json(task);
});

app.post("/api/tasks", (req, res) => {
  const { error, value } = validate(req.body);
  if (error) return res.status(400).json({ error });
  const info = insert.run(value);
  res.status(201).json(getOne.get(info.lastInsertRowid));
});

app.put("/api/tasks/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!getOne.get(id)) return res.status(404).json({ error: "Task not found" });
  const { error, value } = validate(req.body);
  if (error) return res.status(400).json({ error });
  update.run({ ...value, id });
  res.json(getOne.get(id));
});

app.delete("/api/tasks/:id", (req, res) => {
  const info = remove.run(Number(req.params.id));
  if (info.changes === 0) return res.status(404).json({ error: "Task not found" });
  res.status(204).send();
});

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON in request body" });
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

app.listen(PORT, () => console.log(`Task tracker running at http://localhost:${PORT}`));
