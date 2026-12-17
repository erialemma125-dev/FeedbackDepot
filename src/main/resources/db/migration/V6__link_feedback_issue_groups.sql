ALTER TABLE feedbacks
    ADD COLUMN issue_group_id BIGINT UNSIGNED DEFAULT NULL,
    ADD INDEX ix_feedbacks_project_group_created (project_id, issue_group_id, created_at, id),
    ADD CONSTRAINT fk_feedbacks_issue_group FOREIGN KEY (project_id, issue_group_id)
        REFERENCES feedback_issue_groups (project_id, id) ON DELETE RESTRICT;
