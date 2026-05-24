-- ClaimGuard AI — PostgreSQL Schema
-- Run once: psql -U postgres -d claimguard -f schema.sql
-- Or: npm run db:init

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users
CREATE TABLE IF NOT EXISTS users (
    id          VARCHAR(20)  PRIMARY KEY,
    name        VARCHAR(255) NOT NULL,
    email       VARCHAR(255) UNIQUE NOT NULL,
    role        VARCHAR(100),
    status      VARCHAR(50)  DEFAULT 'Active',
    created_at  TIMESTAMPTZ  DEFAULT NOW()
);

-- Claims
CREATE TABLE IF NOT EXISTS claims (
    id             VARCHAR(30)    PRIMARY KEY,
    customer_name  VARCHAR(255),
    customer_id    VARCHAR(20),
    incident_date  DATE,
    vehicle_reg    VARCHAR(50),
    amount         DECIMAL(12, 2) DEFAULT 0,
    status         VARCHAR(50)    DEFAULT 'Pending',
    fraud_score    INTEGER        DEFAULT 0,
    risk_level     VARCHAR(20)    DEFAULT 'Low',
    assigned_to    VARCHAR(255),
    title          VARCHAR(500),
    description    TEXT,
    location       VARCHAR(500),
    ai_notes       TEXT,
    ml_analysis    JSONB,
    created_at     TIMESTAMPTZ    DEFAULT NOW(),
    updated_at     TIMESTAMPTZ    DEFAULT NOW()
);

-- Claim images stored in S3
CREATE TABLE IF NOT EXISTS claim_images (
    id                SERIAL       PRIMARY KEY,
    claim_id          VARCHAR(30)  REFERENCES claims(id) ON DELETE CASCADE,
    s3_key            VARCHAR(1000) NOT NULL,
    s3_url            TEXT         NOT NULL,
    image_type        VARCHAR(50)  DEFAULT 'vehicle',
    original_filename VARCHAR(500),
    file_size         INTEGER,
    uploaded_at       TIMESTAMPTZ  DEFAULT NOW()
);

-- Per-claim verification checklist
CREATE TABLE IF NOT EXISTS verification_checklists (
    claim_id             VARCHAR(30) PRIMARY KEY REFERENCES claims(id) ON DELETE CASCADE,
    authenticity_scan    VARCHAR(20) DEFAULT 'PENDING',
    font_consistency     VARCHAR(20) DEFAULT 'PENDING',
    signature_presence   VARCHAR(20) DEFAULT 'PENDING',
    tampering_indicators VARCHAR(20) DEFAULT 'PENDING',
    date_validity_check  VARCHAR(20) DEFAULT 'PENDING',
    updated_at           TIMESTAMPTZ DEFAULT NOW()
);

-- ML analysis results (one row per scan run)
CREATE TABLE IF NOT EXISTS ml_analysis_results (
    id                  SERIAL       PRIMARY KEY,
    claim_id            VARCHAR(30)  REFERENCES claims(id) ON DELETE CASCADE,
    image_id            INTEGER      REFERENCES claim_images(id),
    fake_image_result   JSONB,
    tampering_result    JSONB,
    damage_result       JSONB,
    metadata_result     JSONB,
    document_result     JSONB,
    fraud_score_result  JSONB,
    overall_fraud_score INTEGER,
    risk_level          VARCHAR(20),
    analyzed_at         TIMESTAMPTZ  DEFAULT NOW()
);

-- AI model registry
CREATE TABLE IF NOT EXISTS ai_models (
    id           VARCHAR(50)   PRIMARY KEY,
    name         VARCHAR(255),
    type         VARCHAR(100),
    status       VARCHAR(50)   DEFAULT 'ACTIVE',
    accuracy     DECIMAL(5, 2),
    last_trained DATE,
    progress     INTEGER       DEFAULT 100,
    description  TEXT,
    updated_at   TIMESTAMPTZ   DEFAULT NOW()
);

-- System audit log
CREATE TABLE IF NOT EXISTS audit_logs (
    id         SERIAL       PRIMARY KEY,
    timestamp  TIMESTAMPTZ  DEFAULT NOW(),
    user_id    VARCHAR(20),
    username   VARCHAR(255),
    action     VARCHAR(255),
    details    TEXT,
    ip_address VARCHAR(100)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_claims_status       ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_risk_level   ON claims(risk_level);
CREATE INDEX IF NOT EXISTS idx_claims_created_at   ON claims(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_claim_images_claim  ON claim_images(claim_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_ts       ON audit_logs(timestamp DESC);

-- Seed AI model registry
INSERT INTO ai_models (id, name, type, status, accuracy, last_trained, description)
VALUES
  ('mdl-efficientnet', 'EfficientNet-B4 Fake Detector',  'Image Classification', 'ACTIVE', 94.2, CURRENT_DATE, 'Detects AI-generated vs real vehicle images'),
  ('mdl-unet',         'U-Net Tamper Segmentation',       'Semantic Segmentation', 'ACTIVE', 91.7, CURRENT_DATE, 'Pixel-level tampering mask via ELA input'),
  ('mdl-yolov8',       'YOLOv8m Damage Detector',         'Object Detection',      'ACTIVE', 88.5, CURRENT_DATE, 'Bounding box detection of vehicle damage types'),
  ('mdl-resnet50',     'ResNet50 Severity Classifier',    'Image Classification',  'ACTIVE', 86.3, CURRENT_DATE, 'Minor/Moderate/Severe damage classification'),
  ('mdl-doctr',        'DocTR Document OCR',              'OCR / NLP',             'ACTIVE', 96.1, CURRENT_DATE, 'Insurance policy and document text extraction'),
  ('mdl-xgboost',      'XGBoost Fraud Scorer',            'Gradient Boosting',     'ACTIVE', 92.8, CURRENT_DATE, 'Combines all module scores into final fraud probability')
ON CONFLICT (id) DO NOTHING;
