CREATE TABLE app_user (
    id BIGINT NOT NULL AUTO_INCREMENT,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_app_user PRIMARY KEY (id),
    CONSTRAINT uk_app_user_email UNIQUE (email),
    CONSTRAINT chk_app_user_role CHECK (role IN ('MANAGER', 'EMPLOYEE'))
) ENGINE=InnoDB;

CREATE TABLE employee (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NULL,
    employee_code VARCHAR(40) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    job_title VARCHAR(120) NULL,
    department VARCHAR(120) NULL,
    hire_date DATE NULL,
    CONSTRAINT pk_employee PRIMARY KEY (id),
    CONSTRAINT uk_employee_code UNIQUE (employee_code),
    CONSTRAINT uk_employee_user UNIQUE (user_id),
    CONSTRAINT fk_employee_user FOREIGN KEY (user_id) REFERENCES app_user (id),
    INDEX idx_employee_name (last_name, first_name)
) ENGINE=InnoDB;

CREATE TABLE skill (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(100) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_skill PRIMARY KEY (id),
    CONSTRAINT uk_skill_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE employee_skill (
    id BIGINT NOT NULL AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    proficiency_level INT NOT NULL,
    CONSTRAINT pk_employee_skill PRIMARY KEY (id),
    CONSTRAINT uk_employee_skill UNIQUE (employee_id, skill_id),
    CONSTRAINT fk_employee_skill_employee FOREIGN KEY (employee_id) REFERENCES employee (id),
    CONSTRAINT fk_employee_skill_skill FOREIGN KEY (skill_id) REFERENCES skill (id),
    CONSTRAINT chk_employee_skill_proficiency CHECK (proficiency_level BETWEEN 1 AND 5),
    INDEX idx_employee_skill_skill (skill_id)
) ENGINE=InnoDB;

CREATE TABLE project (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(180) NOT NULL,
    description TEXT NULL,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    CONSTRAINT pk_project PRIMARY KEY (id),
    CONSTRAINT uk_project_code UNIQUE (code),
    CONSTRAINT chk_project_status CHECK (status IN ('PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_project_dates CHECK (end_date IS NULL OR end_date >= start_date),
    INDEX idx_project_status_dates (status, start_date, end_date)
) ENGINE=InnoDB;

CREATE TABLE project_requirement (
    id BIGINT NOT NULL AUTO_INCREMENT,
    project_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    minimum_proficiency INT NOT NULL,
    required_count INT NOT NULL DEFAULT 1,
    CONSTRAINT pk_project_requirement PRIMARY KEY (id),
    CONSTRAINT uk_project_requirement_skill UNIQUE (project_id, skill_id),
    CONSTRAINT fk_project_requirement_project FOREIGN KEY (project_id) REFERENCES project (id),
    CONSTRAINT fk_project_requirement_skill FOREIGN KEY (skill_id) REFERENCES skill (id),
    CONSTRAINT chk_project_requirement_proficiency CHECK (minimum_proficiency BETWEEN 1 AND 5),
    CONSTRAINT chk_project_requirement_count CHECK (required_count > 0),
    INDEX idx_project_requirement_skill (skill_id)
) ENGINE=InnoDB;

CREATE TABLE allocation (
    id BIGINT NOT NULL AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    project_id BIGINT NOT NULL,
    allocation_percentage DECIMAL(5,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    CONSTRAINT pk_allocation PRIMARY KEY (id),
    CONSTRAINT fk_allocation_employee FOREIGN KEY (employee_id) REFERENCES employee (id),
    CONSTRAINT fk_allocation_project FOREIGN KEY (project_id) REFERENCES project (id),
    CONSTRAINT chk_allocation_percentage CHECK (allocation_percentage > 0 AND allocation_percentage <= 100),
    CONSTRAINT chk_allocation_status CHECK (status IN ('ACTIVE', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_allocation_dates CHECK (end_date IS NULL OR end_date >= start_date),
    INDEX idx_allocation_employee_dates_status (employee_id, start_date, end_date, status),
    INDEX idx_allocation_project (project_id)
) ENGINE=InnoDB;

CREATE TABLE project_task (
    id BIGINT NOT NULL AUTO_INCREMENT,
    project_id BIGINT NOT NULL,
    assignee_id BIGINT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NULL,
    due_date DATE NULL,
    status VARCHAR(20) NOT NULL,
    progress_percent INT NOT NULL DEFAULT 0,
    CONSTRAINT pk_project_task PRIMARY KEY (id),
    CONSTRAINT fk_task_project FOREIGN KEY (project_id) REFERENCES project (id),
    CONSTRAINT fk_task_assignee FOREIGN KEY (assignee_id) REFERENCES employee (id),
    CONSTRAINT chk_task_status CHECK (status IN ('TODO', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT chk_task_progress CHECK (progress_percent BETWEEN 0 AND 100),
    INDEX idx_task_project (project_id),
    INDEX idx_task_assignee_status (assignee_id, status)
) ENGINE=InnoDB;

CREATE TABLE timesheet (
    id BIGINT NOT NULL AUTO_INCREMENT,
    employee_id BIGINT NOT NULL,
    task_id BIGINT NOT NULL,
    work_date DATE NOT NULL,
    working_hours DECIMAL(4,2) NOT NULL,
    notes TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'APPROVED',
    submitted_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_timesheet PRIMARY KEY (id),
    CONSTRAINT uk_timesheet_employee_task_date UNIQUE (employee_id, task_id, work_date),
    CONSTRAINT fk_timesheet_employee FOREIGN KEY (employee_id) REFERENCES employee (id),
    CONSTRAINT fk_timesheet_task FOREIGN KEY (task_id) REFERENCES project_task (id),
    CONSTRAINT chk_timesheet_hours CHECK (working_hours > 0 AND working_hours <= 24),
    CONSTRAINT chk_timesheet_status CHECK (status = 'APPROVED'),
    INDEX idx_timesheet_employee_date (employee_id, work_date),
    INDEX idx_timesheet_task (task_id)
) ENGINE=InnoDB;
