const express = require("express");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const app = express();
app.use(express.json());
app.use(express.static("public"));

// ── Database setup ────────────────────────────────────────────────────────────
// On Glitch, /app/.data is the persistent folder that survives restarts
const dataDir = process.env.PROJECT_DOMAIN ? "/app/.data" : path.join(__dirname, ".data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, "tracker.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS income (
    id TEXT PRIMARY KEY,
    date TEXT,
    category TEXT,
    location TEXT,
    amount REAL,
    notes TEXT,
    source TEXT,
    isCash INTEGER DEFAULT 0,
    createdAt TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    date TEXT,
    category TEXT,
    location TEXT,
    amount REAL,
    notes TEXT,
    vendor TEXT,
    createdAt TEXT DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    invoiceNo TEXT,
    date TEXT,
    dueDate TEXT,
    client TEXT,
    description TEXT,
    category TEXT,
    amount REAL,
    status TEXT DEFAULT 'Raised',
    paidAmount REAL DEFAULT 0,
    tdsDeducted REAL DEFAULT 0,
    paidDate TEXT,
    notes TEXT,
    createdAt TEXT DEFAULT (datetime('now'))
  );
`);

// ── Income routes ─────────────────────────────────────────────────────────────
app.get("/api/income", (req, res) => {
  const rows = db.prepare("SELECT * FROM income ORDER BY date DESC").all();
  res.json(rows.map(r => ({ ...r, isCash: !!r.isCash })));
});

app.post("/api/income", (req, res) => {
  const { id, date, category, location, amount, notes, source, isCash } = req.body;
  db.prepare(`INSERT INTO income (id, date, category, location, amount, notes, source, isCash) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, date, category, location, amount, notes || "", source || "Manual", isCash ? 1 : 0);
  res.json({ ok: true });
});

app.delete("/api/income/:id", (req, res) => {
  db.prepare("DELETE FROM income WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// ── Expense routes ────────────────────────────────────────────────────────────
app.get("/api/expenses", (req, res) => {
  const rows = db.prepare("SELECT * FROM expenses ORDER BY date DESC").all();
  res.json(rows);
});

app.post("/api/expenses", (req, res) => {
  const { id, date, category, location, amount, notes, vendor } = req.body;
  db.prepare(`INSERT INTO expenses (id, date, category, location, amount, notes, vendor) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(id, date, category, location, amount, notes || "", vendor || "");
  res.json({ ok: true });
});

app.delete("/api/expenses/:id", (req, res) => {
  db.prepare("DELETE FROM expenses WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// ── Invoice routes ────────────────────────────────────────────────────────────
app.get("/api/invoices", (req, res) => {
  const rows = db.prepare("SELECT * FROM invoices ORDER BY date DESC").all();
  res.json(rows);
});

app.post("/api/invoices", (req, res) => {
  const { id, invoiceNo, date, dueDate, client, description, category, amount, status, paidAmount, tdsDeducted, paidDate, notes } = req.body;
  db.prepare(`INSERT INTO invoices (id, invoiceNo, date, dueDate, client, description, category, amount, status, paidAmount, tdsDeducted, paidDate, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, invoiceNo, date, dueDate || "", client, description || "", category, amount, status || "Raised", paidAmount || 0, tdsDeducted || 0, paidDate || "", notes || "");
  res.json({ ok: true });
});

app.patch("/api/invoices/:id", (req, res) => {
  const fields = req.body;
  const sets = Object.keys(fields).map(k => `${k} = ?`).join(", ");
  const vals = [...Object.values(fields), req.params.id];
  db.prepare(`UPDATE invoices SET ${sets} WHERE id = ?`).run(...vals);
  res.json({ ok: true });
});

app.delete("/api/invoices/:id", (req, res) => {
  db.prepare("DELETE FROM invoices WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

// ── Export all data ───────────────────────────────────────────────────────────
app.get("/api/export", (req, res) => {
  const income = db.prepare("SELECT * FROM income ORDER BY date DESC").all();
  const expenses = db.prepare("SELECT * FROM expenses ORDER BY date DESC").all();
  const invoices = db.prepare("SELECT * FROM invoices ORDER BY date DESC").all();
  res.setHeader("Content-Disposition", `attachment; filename="tracker-backup-${new Date().toISOString().slice(0,10)}.json"`);
  res.json({ income, expenses, invoices });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Tracker running on port ${PORT}`));
