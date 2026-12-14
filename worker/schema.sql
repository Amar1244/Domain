CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  service TEXT NOT NULL,
  message TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_leads (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  service TEXT,
  service_selected_at TEXT
);

CREATE TABLE IF NOT EXISTS chat_lead_briefs (
  lead_id TEXT PRIMARY KEY NOT NULL REFERENCES chat_leads(id),
  brief TEXT NOT NULL
);

-- Admin (/admin). One row per lead or project. Website enquiries and chat leads are
-- linked by source and source_id; leads added by hand keep their own details here.
-- Name, phone and other contact columns override the original enquiry when edited.
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL CHECK (source IN ('enquiry', 'chat', 'manual')),
  source_id TEXT,
  name TEXT,
  phone TEXT,
  email TEXT,
  service TEXT,
  details TEXT,
  business TEXT,
  city TEXT,
  stage TEXT NOT NULL DEFAULT 'new' CHECK (stage IN ('new', 'contacted', 'quoted', 'won', 'lost', 'spam')),
  work_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (work_status IN ('not_started', 'in_progress', 'client_review', 'submitted', 'completed')),
  quoted_amount INTEGER,
  agreed_amount INTEGER,
  lost_reason TEXT,
  read_at TEXT,
  contacted_at TEXT,
  won_at TEXT,
  next_follow_up TEXT,
  due_date TEXT,
  submitted_at TEXT,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (source, source_id)
);
CREATE INDEX IF NOT EXISTS deals_stage ON deals (stage, archived);

-- Amounts are whole rupees.
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  kind TEXT NOT NULL CHECK (kind IN ('advance', 'part', 'final')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_on TEXT NOT NULL,
  method TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS payments_deal ON payments (deal_id);

CREATE TABLE IF NOT EXISTS deal_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS notes_deal ON deal_notes (deal_id);

-- Every change made in the admin, shown as the lead's history.
CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  actor TEXT,
  detail TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS activity_deal ON activity_log (deal_id);

-- Wrong admin passwords, used to pause sign-in after repeated tries. Rows older than a day are removed.
CREATE TABLE IF NOT EXISTS admin_login_failures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS admin_login_failures_time ON admin_login_failures (created_at);
