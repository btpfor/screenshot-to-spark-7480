-- Additive preparation only; apply once to existing D1 after schema inspection
-- and separate production authorization. No existing row is changed.
CREATE TABLE admission_requests (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL CHECK(length(first_name) BETWEEN 1 AND 100),
  last_name TEXT NOT NULL CHECK(length(last_name) BETWEEN 1 AND 100),
  birth_date TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
  address TEXT NOT NULL, city TEXT NOT NULL, profession TEXT NOT NULL,
  experience TEXT NOT NULL, license_number TEXT NOT NULL, license_expiry TEXT NOT NULL,
  owns_vehicle INTEGER NOT NULL CHECK(owns_vehicle IN (0,1)), vehicle_type TEXT,
  status TEXT NOT NULL DEFAULT 'attente' CHECK(status IN ('attente','examen','incomplet','acceptee','refusee')),
  admin_note TEXT NOT NULL DEFAULT '', refusal_reason TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'non_confirme' CHECK(payment_status IN ('non_confirme','confirme')),
  payment_note TEXT NOT NULL DEFAULT '', payment_confirmed_at TEXT, payment_confirmed_by TEXT REFERENCES users(id),
  member_id TEXT UNIQUE REFERENCES members(id), processed_by TEXT REFERENCES users(id), processed_at TEXT,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version INTEGER NOT NULL DEFAULT 0, conversion_token TEXT UNIQUE,
  CHECK((status = 'acceptee' AND member_id IS NOT NULL) OR (status <> 'acceptee' AND member_id IS NULL)),
  CHECK(owns_vehicle = 0 OR length(vehicle_type) > 0),
  CHECK((payment_status = 'confirme' AND payment_confirmed_at IS NOT NULL AND payment_confirmed_by IS NOT NULL) OR payment_status = 'non_confirme')
);
CREATE UNIQUE INDEX admission_open_phone ON admission_requests(phone) WHERE status <> 'refusee';
CREATE UNIQUE INDEX admission_open_email ON admission_requests(email) WHERE email IS NOT NULL AND status <> 'refusee';
CREATE INDEX admission_status_date ON admission_requests(status, submitted_at);
CREATE INDEX admission_name ON admission_requests(last_name, first_name);
CREATE TABLE admission_submission_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts >= 0),
  expires_at INTEGER NOT NULL
);