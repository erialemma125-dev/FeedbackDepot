ALTER TABLE feedbacks
    ADD COLUMN software_version VARCHAR(64) COLLATE utf8mb4_0900_bin DEFAULT NULL,
    ADD COLUMN release_channel VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
    ADD COLUMN system_environment VARCHAR(200) DEFAULT NULL,
    ADD COLUMN reproduction_steps VARCHAR(2000) DEFAULT NULL,
    ADD CONSTRAINT ck_feedbacks_release_channel CHECK (release_channel IN ('STABLE', 'BETA', 'OTHER')),
    ADD INDEX ix_feedbacks_project_version_created (project_id, software_version, created_at, id);
