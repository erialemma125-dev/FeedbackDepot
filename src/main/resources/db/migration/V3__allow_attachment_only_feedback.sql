ALTER TABLE feedbacks
    DROP CHECK ck_feedbacks_content,
    ADD CONSTRAINT ck_feedbacks_content_length CHECK (CHAR_LENGTH(content) <= 5000);
