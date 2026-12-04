CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) NOT NULL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_email (email),
    INDEX idx_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS investigations (
    id CHAR(36) NOT NULL PRIMARY KEY,
    user_id CHAR(36) NOT NULL,
    title VARCHAR(200) NOT NULL,
    case_type VARCHAR(50) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'created',
    current_stage VARCHAR(64) NOT NULL DEFAULT 'initialized',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_investigations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_investigations_user_created (user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evidence_items (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    evidence_type VARCHAR(32) NOT NULL,
    original_filename VARCHAR(255) NULL,
    stored_rel_path VARCHAR(255) NULL UNIQUE,
    mime_type VARCHAR(128) NULL,
    byte_size BIGINT NOT NULL DEFAULT 0,
    raw_url TEXT NULL,
    metadata_json JSON NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_evidence_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    CONSTRAINT fk_evidence_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_evidence_investigation (investigation_id),
    INDEX idx_evidence_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS evidence_hashes (
    id CHAR(36) NOT NULL PRIMARY KEY,
    evidence_id CHAR(36) NOT NULL UNIQUE,
    sha256_hex CHAR(64) NOT NULL,
    verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hash_evidence FOREIGN KEY (evidence_id) REFERENCES evidence_items(id) ON DELETE CASCADE,
    INDEX idx_evidence_sha256 (sha256_hex)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS analysis_executions (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    evidence_id CHAR(36) NULL,
    analyzer_name VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP NULL,
    error_detail TEXT NULL,
    CONSTRAINT fk_exec_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    CONSTRAINT fk_exec_evidence FOREIGN KEY (evidence_id) REFERENCES evidence_items(id) ON DELETE SET NULL,
    INDEX idx_exec_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS signals (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    evidence_id CHAR(36) NULL,
    signal_type VARCHAR(64) NOT NULL,
    normalized_value VARCHAR(512) NOT NULL,
    source_analyzer VARCHAR(64) NOT NULL,
    confidence DECIMAL(4,3) NOT NULL DEFAULT 1.000,
    explanation TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_signals_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    CONSTRAINT fk_signals_evidence FOREIGN KEY (evidence_id) REFERENCES evidence_items(id) ON DELETE SET NULL,
    INDEX idx_signals_dedup (investigation_id, signal_type, normalized_value(191))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS correlations (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    source_signal_id CHAR(36) NOT NULL,
    target_signal_id CHAR(36) NOT NULL,
    relation_type VARCHAR(64) NOT NULL,
    shared_indicator VARCHAR(512) NOT NULL,
    explanation TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_corr_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    CONSTRAINT fk_corr_src FOREIGN KEY (source_signal_id) REFERENCES signals(id) ON DELETE CASCADE,
    CONSTRAINT fk_corr_dst FOREIGN KEY (target_signal_id) REFERENCES signals(id) ON DELETE CASCADE,
    INDEX idx_corr_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS findings (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    finding_code VARCHAR(64) NOT NULL,
    category VARCHAR(64) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    evidence_refs_json JSON NOT NULL,
    detection_method VARCHAR(128) NOT NULL,
    confidence DECIMAL(4,3) NOT NULL DEFAULT 1.000,
    recommendation TEXT NOT NULL,
    limitations TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_findings_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    INDEX idx_findings_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS risk_assessments (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL UNIQUE,
    engine_version VARCHAR(32) NOT NULL,
    numeric_score INT NOT NULL,
    risk_level VARCHAR(16) NOT NULL,
    score_breakdown_json JSON NOT NULL,
    calculated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_risk_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_explanation_records (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    user_consented BOOLEAN NOT NULL DEFAULT FALSE,
    provider VARCHAR(64) NOT NULL,
    model_name VARCHAR(64) NOT NULL,
    sanitized_prompt_hash CHAR(64) NOT NULL,
    explanation_text MEDIUMTEXT NULL,
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ai_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    INDEX idx_ai_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reports (
    id CHAR(36) NOT NULL PRIMARY KEY,
    investigation_id CHAR(36) NOT NULL,
    format VARCHAR(16) NOT NULL,
    file_rel_path VARCHAR(255) NOT NULL,
    sha256_hex CHAR(64) NOT NULL,
    generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reports_investigation FOREIGN KEY (investigation_id) REFERENCES investigations(id) ON DELETE CASCADE,
    INDEX idx_reports_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id CHAR(36) NULL,
    investigation_id CHAR(36) NULL,
    action VARCHAR(64) NOT NULL,
    resource_type VARCHAR(64) NOT NULL,
    resource_id VARCHAR(64) NULL,
    ip_address VARCHAR(64) NULL,
    details_json JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_user_created (user_id, created_at),
    INDEX idx_audit_investigation (investigation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;