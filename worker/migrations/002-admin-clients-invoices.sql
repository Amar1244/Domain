-- Admin: clients, project tracking and invoices. Adds tables and columns only; no
-- existing row is changed or removed. Run this ONCE on a database that already has
-- the tables from schema.sql (ALTER TABLE ... ADD COLUMN fails if run a second time,
-- which is harmless: the columns are already there).

CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  business TEXT,
  phone TEXT,
  email TEXT,
  city TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE deals ADD COLUMN client_id INTEGER REFERENCES clients(id);
ALTER TABLE deals ADD COLUMN project_name TEXT;
ALTER TABLE deals ADD COLUMN next_action TEXT;
ALTER TABLE deals ADD COLUMN waiting_on TEXT;
ALTER TABLE deals ADD COLUMN demo_url TEXT;
CREATE INDEX IF NOT EXISTS deals_client ON deals (client_id);

-- Handover checklist and client approvals for a project.
CREATE TABLE IF NOT EXISTS project_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  kind TEXT NOT NULL CHECK (kind IN ('handover', 'approval')),
  label TEXT NOT NULL,
  done_at TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS project_items_deal ON project_items (deal_id);

-- Amounts are whole rupees, like payments.
CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  number TEXT NOT NULL UNIQUE,
  issue_date TEXT NOT NULL,
  due_date TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'issued', 'void')),
  terms TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS invoices_deal ON invoices (deal_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id),
  description TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  rate INTEGER NOT NULL CHECK (rate >= 0),
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS invoice_items_invoice ON invoice_items (invoice_id);

-- A payment can be applied to one invoice. Applying an advance does not add a payment.
ALTER TABLE payments ADD COLUMN invoice_id INTEGER REFERENCES invoices(id);
CREATE INDEX IF NOT EXISTS payments_invoice ON payments (invoice_id);

-- Business details printed on invoices, filled in from Settings.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
