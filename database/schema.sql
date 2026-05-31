-- ============================================================
-- TaskFlow - Complete Database Schema
-- Run this in your Supabase SQL Editor
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- EXTENSIONS
-- ────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ────────────────────────────────────────────────────────────
-- PROFILES
-- Extends auth.users with role and app-level data
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email       TEXT NOT NULL,
  full_name   TEXT NOT NULL DEFAULT '',
  role        TEXT NOT NULL DEFAULT 'employee'
              CHECK (role IN ('super_admin', 'manager', 'employee')),
  avatar_url  TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- DEPARTMENTS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.departments (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- EMPLOYEES
-- Extended employee record linked to a profile
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.employees (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id      UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  employee_code   TEXT UNIQUE NOT NULL,
  department_id   UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  designation     TEXT NOT NULL,
  phone           TEXT,
  date_joined     DATE NOT NULL DEFAULT CURRENT_DATE,
  status          TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('active', 'inactive')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- TASKS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.tasks (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title         TEXT NOT NULL,
  description   TEXT,
  priority      TEXT NOT NULL DEFAULT 'medium'
                CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  weight        DECIMAL(5,2) NOT NULL DEFAULT 1.0
                CHECK (weight > 0),
  due_date      TIMESTAMPTZ,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'in_progress', 'completed', 'overdue')),
  assigned_to   UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  assigned_by   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes         TEXT,
  completed_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- HOLIDAYS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.holidays (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name          TEXT NOT NULL,
  holiday_date  DATE NOT NULL UNIQUE,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- PERFORMANCE SCORES
-- One record per completed task
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.performance_scores (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id   UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  task_id       UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE UNIQUE,
  score         DECIMAL(10,2) NOT NULL DEFAULT 0,
  is_on_time    BOOLEAN NOT NULL DEFAULT false,
  completed_at  TIMESTAMPTZ NOT NULL,
  period_month  SMALLINT NOT NULL,
  period_year   SMALLINT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_performance_employee
  ON public.performance_scores (employee_id);
CREATE INDEX IF NOT EXISTS idx_performance_period
  ON public.performance_scores (period_year, period_month);

-- ────────────────────────────────────────────────────────────
-- NOTIFICATIONS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.notifications (
  id        UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title     TEXT NOT NULL,
  message   TEXT NOT NULL,
  type      TEXT NOT NULL
            CHECK (type IN ('task_assigned', 'due_tomorrow', 'overdue', 'general')),
  is_read   BOOLEAN NOT NULL DEFAULT false,
  task_id   UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user
  ON public.notifications (user_id, is_read);

-- ────────────────────────────────────────────────────────────
-- SETTINGS
-- Key-value store for runtime configuration
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.settings (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,
  value       JSONB NOT NULL,
  description TEXT,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
-- INDEXES
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to   ON public.tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status        ON public.tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date      ON public.tasks (due_date);
CREATE INDEX IF NOT EXISTS idx_employees_status    ON public.employees (status);
CREATE INDEX IF NOT EXISTS idx_employees_dept      ON public.employees (department_id);

-- ────────────────────────────────────────────────────────────
-- FUNCTIONS
-- ────────────────────────────────────────────────────────────

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Create profile on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'employee')
  );
  RETURN NEW;
END;
$$;

-- ────────────────────────────────────────────────────────────
-- TRIGGERS
-- ────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS handle_profiles_updated_at ON public.profiles;
CREATE TRIGGER handle_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_employees_updated_at ON public.employees;
CREATE TRIGGER handle_employees_updated_at
  BEFORE UPDATE ON public.employees
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS handle_tasks_updated_at ON public.tasks;
CREATE TRIGGER handle_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ────────────────────────────────────────────────────────────
ALTER TABLE public.profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.holidays          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings          ENABLE ROW LEVEL SECURITY;

-- Helper: get current user role
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

-- Helper: is admin or manager
CREATE OR REPLACE FUNCTION public.is_manager_or_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('super_admin', 'manager')
  );
$$;

-- PROFILES policies
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (
    id = auth.uid()
    OR public.is_manager_or_admin()
  );

-- DEPARTMENTS policies
CREATE POLICY "departments_select" ON public.departments
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "departments_modify" ON public.departments
  FOR ALL USING (public.is_manager_or_admin());

-- EMPLOYEES policies
CREATE POLICY "employees_select" ON public.employees
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "employees_modify" ON public.employees
  FOR ALL USING (public.is_manager_or_admin());

-- TASKS policies
CREATE POLICY "tasks_select" ON public.tasks
  FOR SELECT USING (
    auth.uid() IS NOT NULL AND (
      public.is_manager_or_admin()
      OR assigned_to IN (
        SELECT id FROM public.employees WHERE profile_id = auth.uid()
      )
    )
  );

CREATE POLICY "tasks_insert" ON public.tasks
  FOR INSERT WITH CHECK (public.is_manager_or_admin());

CREATE POLICY "tasks_update" ON public.tasks
  FOR UPDATE USING (
    public.is_manager_or_admin()
    OR assigned_to IN (
      SELECT id FROM public.employees WHERE profile_id = auth.uid()
    )
  );

CREATE POLICY "tasks_delete" ON public.tasks
  FOR DELETE USING (public.is_manager_or_admin());

-- HOLIDAYS policies
CREATE POLICY "holidays_select" ON public.holidays
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "holidays_modify" ON public.holidays
  FOR ALL USING (
    public.current_user_role() = 'super_admin'
    OR public.is_manager_or_admin()
  );

-- PERFORMANCE SCORES policies
CREATE POLICY "scores_select" ON public.performance_scores
  FOR SELECT USING (
    public.is_manager_or_admin()
    OR employee_id IN (
      SELECT id FROM public.employees WHERE profile_id = auth.uid()
    )
  );

CREATE POLICY "scores_modify" ON public.performance_scores
  FOR ALL USING (public.is_manager_or_admin());

-- NOTIFICATIONS policies
CREATE POLICY "notifications_select" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "notifications_update" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "notifications_insert" ON public.notifications
  FOR INSERT WITH CHECK (true);

-- SETTINGS policies
CREATE POLICY "settings_select" ON public.settings
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "settings_update" ON public.settings
  FOR UPDATE USING (public.current_user_role() = 'super_admin');

-- ────────────────────────────────────────────────────────────
-- SEED DATA
-- ────────────────────────────────────────────────────────────

-- Default settings
INSERT INTO public.settings (key, value, description) VALUES
  ('score_on_time', '100'::jsonb,  'Points per weight unit for on-time completion'),
  ('score_late',    '0'::jsonb,    'Points per weight unit for late completion'),
  ('app_name',      '"TaskFlow"'::jsonb, 'Application display name'),
  ('company_name',  '"My Company"'::jsonb, 'Company name shown in reports')
ON CONFLICT (key) DO NOTHING;

-- Default departments
INSERT INTO public.departments (name, description) VALUES
  ('Engineering',    'Software development and technical operations'),
  ('Marketing',      'Marketing, branding, and growth'),
  ('Sales',          'Sales and business development'),
  ('Operations',     'Day-to-day business operations'),
  ('Human Resources','People management and culture'),
  ('Finance',        'Finance and accounting')
ON CONFLICT (name) DO NOTHING;
