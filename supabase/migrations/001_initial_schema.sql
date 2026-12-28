-- ==============================================================================
-- ResultPulse Initial PostgreSQL Schema & Row Level Security
-- StormForge Technologies
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. Users
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  consent_accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. Student Profiles
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  registration_number TEXT NOT NULL UNIQUE,
  date_of_birth_encrypted TEXT NOT NULL,
  institution TEXT,
  department TEXT,
  regulation TEXT,
  monitoring_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  monitoring_status TEXT NOT NULL DEFAULT 'REGISTERED' CHECK (
    monitoring_status IN (
      'NOT_REGISTERED',
      'REGISTERED',
      'CONSENT_CONFIRMED',
      'AUTOMATION_ACTIVATING',
      'MONITORING_ACTIVE',
      'PUBLICATION_DETECTED',
      'RESULT_AVAILABILITY_CONFIRMED',
      'ACQUISITION_QUEUED',
      'AUTHENTICATION_VALIDATED',
      'RESULT_EXTRACTED',
      'RESULT_VERIFIED',
      'RESULT_STORED',
      'NOTIFICATION_SENT',
      'AUTHENTICATION_REQUIRED',
      'PORTAL_UNAVAILABLE',
      'CAPTCHA_ACTION_REQUIRED',
      'EXTRACTION_FAILED',
      'VALIDATION_FAILED',
      'RETRY_SCHEDULED',
      'MONITORING_PAUSED'
    )
  ),
  notify_email BOOLEAN NOT NULL DEFAULT TRUE,
  notify_push BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_profiles_status ON student_profiles(monitoring_status);
CREATE INDEX IF NOT EXISTS idx_student_profiles_enabled ON student_profiles(monitoring_enabled);

-- ------------------------------------------------------------------------------
-- 3. Monitoring Jobs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS monitoring_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_profile_id UUID NOT NULL UNIQUE REFERENCES student_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'PENDING',
  last_checked_at TIMESTAMPTZ,
  next_check_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  failure_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. Publication Events
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS publication_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  event_type TEXT NOT NULL,
  exam_session TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification_status TEXT NOT NULL DEFAULT 'ANNOUNCED' CHECK (
    verification_status IN ('NO_NEW_PUBLICATION', 'ANNOUNCED', 'SERVICE_ACCESSIBLE', 'SERVICE_UNAVAILABLE', 'VERIFIED')
  ),
  evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (source, content_hash)
);

CREATE INDEX IF NOT EXISTS idx_publication_events_detected ON publication_events(detected_at DESC);

-- ------------------------------------------------------------------------------
-- 5. Examination Sessions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS examination_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 10),
  publication_event_id UUID REFERENCES publication_events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, semester)
);

-- ------------------------------------------------------------------------------
-- 6. Student Results
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_profile_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  examination_session_id UUID NOT NULL REFERENCES examination_sessions(id) ON DELETE RESTRICT,
  semester INTEGER NOT NULL CHECK (semester >= 1 AND semester <= 10),
  result_status TEXT NOT NULL,
  source_url TEXT,
  retrieved_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_profile_id, examination_session_id, semester)
);

CREATE INDEX IF NOT EXISTS idx_student_results_profile ON student_results(student_profile_id);

-- ------------------------------------------------------------------------------
-- 7. Subject Results
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subject_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_result_id UUID NOT NULL REFERENCES student_results(id) ON DELETE CASCADE,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  grade TEXT NOT NULL,
  result_status TEXT NOT NULL,
  UNIQUE (student_result_id, subject_code)
);

-- ------------------------------------------------------------------------------
-- 8. Notifications
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 9. Web Push Subscriptions
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. Encrypted Portal Sessions (Reuse when valid, never expose to clients)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS portal_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_profile_id UUID NOT NULL UNIQUE REFERENCES student_profiles(id) ON DELETE CASCADE,
  encrypted_cookies TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'VALID' CHECK (status IN ('VALID', 'EXPIRED', 'REVOKED')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 11. Automation Logs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS automation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_profile_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL,
  message TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_automation_logs_profile_ts ON automation_logs(student_profile_id, timestamp DESC);

-- ------------------------------------------------------------------------------
-- 12. Audit Logs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- Row Level Security (Supabase RLS)
-- ------------------------------------------------------------------------------
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE subject_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE portal_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_logs ENABLE ROW LEVEL SECURITY;

-- Policies (guarded for idempotent local/Supabase execution when auth.uid() exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    EXECUTE 'CREATE POLICY users_own_select ON users FOR SELECT USING (id = auth.uid())';
    EXECUTE 'CREATE POLICY users_own_update ON users FOR UPDATE USING (id = auth.uid())';
    EXECUTE 'CREATE POLICY profiles_own_all ON student_profiles FOR ALL USING (user_id = auth.uid())';
    EXECUTE 'CREATE POLICY jobs_own_select ON monitoring_jobs FOR SELECT USING (student_profile_id IN (SELECT id FROM student_profiles WHERE user_id = auth.uid()))';
    EXECUTE 'CREATE POLICY results_own_select ON student_results FOR SELECT USING (student_profile_id IN (SELECT id FROM student_profiles WHERE user_id = auth.uid()))';
    EXECUTE 'CREATE POLICY subject_results_own_select ON subject_results FOR SELECT USING (student_result_id IN (SELECT sr.id FROM student_results sr JOIN student_profiles sp ON sr.student_profile_id = sp.id WHERE sp.user_id = auth.uid()))';
    EXECUTE 'CREATE POLICY notifications_own_all ON notifications FOR ALL USING (user_id = auth.uid())';
    EXECUTE 'CREATE POLICY push_own_all ON push_subscriptions FOR ALL USING (user_id = auth.uid())';
    EXECUTE 'CREATE POLICY logs_own_select ON automation_logs FOR SELECT USING (student_profile_id IN (SELECT id FROM student_profiles WHERE user_id = auth.uid()))';
  END IF;
END
$$;
