-- File: database/schema.sql
-- Enterprise Attendance Tracker - Full PostgreSQL Schema

-- ============================================================
-- ENUM TYPES
-- ============================================================

CREATE TYPE user_role AS ENUM ('Admin', 'HR', 'Manager', 'Employee', 'Reception');
CREATE TYPE task_status AS ENUM ('Pending', 'InProgress', 'Completed', 'Cancelled');
CREATE TYPE task_priority AS ENUM ('Low', 'Medium', 'High', 'Critical');
CREATE TYPE leave_type AS ENUM ('Normal Leave', 'Work From Home');
CREATE TYPE attendance_status AS ENUM ('Present', 'Absent', 'HalfDay', 'Late', 'OnLeave');
CREATE TYPE timesheet_status AS ENUM ('Pending', 'Approved', 'Rejected');

-- ============================================================
-- USERS TABLE
-- ============================================================

CREATE TABLE users (
    id              SERIAL PRIMARY KEY,
    employee_id     VARCHAR(20) UNIQUE NOT NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    role            user_role NOT NULL DEFAULT 'Employee',
    department      VARCHAR(100),
    designation     VARCHAR(100),
    phone           VARCHAR(20),
    avatar_url      VARCHAR(500),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    date_of_joining DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_employee_id ON users(employee_id);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_department ON users(department);
CREATE INDEX idx_users_is_active ON users(is_active);

-- ============================================================
-- ATTENDANCE TABLE
-- ============================================================

CREATE TABLE attendance (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date            DATE NOT NULL,
    check_in        TIMESTAMPTZ,
    check_out       TIMESTAMPTZ,
    status          attendance_status NOT NULL DEFAULT 'Present',
    work_hours      NUMERIC(5, 2),
    notes           TEXT,
    marked_by       INTEGER REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, date)
);

CREATE INDEX idx_attendance_user_id ON attendance(user_id);
CREATE INDEX idx_attendance_date ON attendance(date);
CREATE INDEX idx_attendance_status ON attendance(status);
CREATE INDEX idx_attendance_user_date ON attendance(user_id, date);

-- ============================================================
-- TASKS TABLE
-- ============================================================

CREATE TABLE tasks (
    id              SERIAL PRIMARY KEY,
    title           VARCHAR(255) NOT NULL,
    description     TEXT,
    assigned_to     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_by     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          task_status NOT NULL DEFAULT 'Pending',
    priority        task_priority NOT NULL DEFAULT 'Medium',
    due_date        DATE,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX idx_tasks_assigned_by ON tasks(assigned_by);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);

-- ============================================================
-- TIMESHEETS TABLE
-- ============================================================

CREATE TABLE timesheets (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id         INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
    date            DATE NOT NULL,
    hours           NUMERIC(4, 2) NOT NULL CHECK (hours > 0 AND hours <= 24),
    description     TEXT,
    status          timesheet_status NOT NULL DEFAULT 'Pending',
    approved_by     INTEGER REFERENCES users(id),
    approved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_timesheets_user_id ON timesheets(user_id);
CREATE INDEX idx_timesheets_task_id ON timesheets(task_id);
CREATE INDEX idx_timesheets_date ON timesheets(date);
CREATE INDEX idx_timesheets_status ON timesheets(status);

-- ============================================================
-- LEAVES TABLE
-- ============================================================

CREATE TABLE leaves (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    leave_type      leave_type NOT NULL,
    start_date      DATE NOT NULL,
    end_date        DATE NOT NULL,
    reason          TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_date >= start_date)
);

CREATE INDEX idx_leaves_user_id ON leaves(user_id);
CREATE INDEX idx_leaves_status ON leaves(status);
CREATE INDEX idx_leaves_start_date ON leaves(start_date);
CREATE INDEX idx_leaves_end_date ON leaves(end_date);
CREATE INDEX idx_leaves_leave_type ON leaves(leave_type);

-- ============================================================
-- HOLIDAYS TABLE
-- ============================================================

CREATE TABLE holidays (
    id              SERIAL PRIMARY KEY,
    name            VARCHAR(255) NOT NULL,
    date            DATE NOT NULL UNIQUE,
    description     TEXT,
    is_optional     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_holidays_date ON holidays(date);

-- ============================================================
-- AUDIT LOGS TABLE (AI Governance)
-- ============================================================

CREATE TYPE audit_action AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'STATUS_CHANGE', 'LOGIN', 'EXPORT');

CREATE TABLE audit_logs (
    id              SERIAL PRIMARY KEY,
    action          audit_action NOT NULL,
    entity_type     VARCHAR(50) NOT NULL,
    entity_id       INTEGER,
    actor_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_role      VARCHAR(20),
    old_value       TEXT,
    new_value       TEXT,
    ip_address      VARCHAR(45),
    metadata_json   TEXT,
    timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity_type ON audit_logs(entity_type);
CREATE INDEX idx_audit_logs_actor_id ON audit_logs(actor_id);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);

-- ============================================================
-- USER CONSENTS TABLE (AI Governance)
-- ============================================================

CREATE TABLE user_consents (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    consent_type    VARCHAR(50) NOT NULL,
    is_granted      BOOLEAN NOT NULL DEFAULT FALSE,
    granted_at      TIMESTAMPTZ,
    withdrawn_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, consent_type)
);

CREATE INDEX idx_user_consents_user_id ON user_consents(user_id);

-- ============================================================
-- FEEDBACKS TABLE (AI Governance)
-- ============================================================

CREATE TYPE feedback_category AS ENUM ('Bug', 'Feature', 'Concern', 'Praise', 'PrivacyIssue');
CREATE TYPE feedback_priority AS ENUM ('Low', 'Medium', 'High', 'Critical');
CREATE TYPE feedback_status AS ENUM ('Open', 'InReview', 'Resolved', 'Closed');

CREATE TABLE feedbacks (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category        feedback_category NOT NULL,
    priority        feedback_priority NOT NULL DEFAULT 'Medium',
    subject         VARCHAR(255) NOT NULL,
    description     TEXT NOT NULL,
    status          feedback_status NOT NULL DEFAULT 'Open',
    admin_response  TEXT,
    resolved_by     INTEGER REFERENCES users(id),
    resolved_at     TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_feedbacks_user_id ON feedbacks(user_id);
CREATE INDEX idx_feedbacks_category ON feedbacks(category);
CREATE INDEX idx_feedbacks_status ON feedbacks(status);

-- ============================================================
-- TRIGGER: Auto-update updated_at on row change
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_updated_at
    BEFORE UPDATE ON attendance FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at
    BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_timesheets_updated_at
    BEFORE UPDATE ON timesheets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_leaves_updated_at
    BEFORE UPDATE ON leaves FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_holidays_updated_at
    BEFORE UPDATE ON holidays FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_consents_updated_at
    BEFORE UPDATE ON user_consents FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feedbacks_updated_at
    BEFORE UPDATE ON feedbacks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SEED: Default Admin User (password: Admin@123)
-- ============================================================

-- INSERT INTO users (employee_id, email, password_hash, first_name, last_name, role, department, designation, date_of_joining) VALUES
-- -- Admin (password: Admin@123)
-- ('EMP001', 'admin@company.com',          '$2b$12$7seaQhceYVJYdi1gaQLaveTJ84zRqptbnR8jWzIKLJzCWiDgm0lJW', 'System',  'Admin',    'Admin',     'IT',            'System Administrator',  '2022-01-01'),

-- -- Employees (password: Emp@1234)
-- ('EMP002', 'rahul.sharma@company.com',   '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Rahul',   'Sharma',   'Employee',  'Engineering',   'Software Engineer',     '2024-03-15'),
-- ('EMP003', 'priya.patel@company.com',    '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Priya',   'Patel',    'Employee',  'Engineering',   'Frontend Developer',    '2024-06-01'),
-- ('EMP004', 'amit.kumar@company.com',     '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Amit',    'Kumar',    'Employee',  'Marketing',     'Marketing Analyst',     '2024-01-10'),
-- ('EMP005', 'sneha.reddy@company.com',    '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Sneha',   'Reddy',    'Employee',  'HR',            'HR Coordinator',        '2024-07-20'),
-- ('EMP006', 'vikram.singh@company.com',   '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Vikram',  'Singh',    'Employee',  'Finance',       'Accountant',            '2023-11-05'),
-- ('EMP007', 'ananya.gupta@company.com',   '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Ananya',  'Gupta',    'Employee',  'Engineering',   'Backend Developer',     '2025-01-08'),
-- ('EMP008', 'ravi.menon@company.com',     '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Ravi',    'Menon',    'Employee',  'Marketing',     'Content Writer',        '2025-02-14'),
-- ('EMP009', 'deepika.nair@company.com',   '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Deepika', 'Nair',     'Employee',  'Engineering',   'QA Engineer',           '2024-09-01'),
-- ('EMP010', 'arjun.das@company.com',      '$2b$12$3fs1FNdR57vAeOoB9AbGZ.fhhfz8zEA.7ufGmfoqdsF7GQAaoH9U6', 'Arjun',   'Das',      'Employee',  'Finance',       'Financial Analyst',     '2024-04-22'),

-- -- Managers (password: Mgr@1234)
-- ('MGR001', 'suresh.iyer@company.com',    '$2b$12$sO9rFeBR571XkRvTW5xRW.OdJid8B9uiAh7lvLc27kNobZsx94i.W', 'Suresh',  'Iyer',     'Manager',   'Engineering',   'Engineering Manager',   '2022-08-01'),
-- ('MGR002', 'kavita.joshi@company.com',   '$2b$12$sO9rFeBR571XkRvTW5xRW.OdJid8B9uiAh7lvLc27kNobZsx94i.W', 'Kavita',  'Joshi',    'Manager',   'Marketing',     'Marketing Manager',     '2023-01-15'),

-- -- HR (password: Hr@12345)
-- ('HR001',  'meera.pillai@company.com',   '$2b$12$NdshEekIm8MqmvY37Q7JU.43ZcNbtwwqegjjpcCltqGq2uUIxjaQW', 'Meera',   'Pillai',   'HR',        'HR',            'HR Manager',            '2022-05-10'),

-- -- Reception (password: Rec@1234)
-- ('REC001', 'pooja.verma@company.com',    '$2b$12$tLcaOpmQRcd74Ji4GGYRLecWukqar9hIQCXLLRUFRbLyzBwR35YWO', 'Pooja',   'Verma',    'Reception', 'Administration','Front Desk Executive',  '2024-02-01');
