-- Issued invoices keep a copy of the client and business details they were issued with,
-- so reprinting an old invoice shows what the client received. Adds one column; changes no rows.
-- Run once in the D1 console. Running it again only reports that the column already exists.
ALTER TABLE invoices ADD COLUMN snapshot TEXT;
