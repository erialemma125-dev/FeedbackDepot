package com.feedbackhub.feedback;

import com.feedbackhub.project.ProjectService;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FeedbackService {
    private final JdbcClient jdbc;
    private final ProjectService projects;

    FeedbackService(JdbcClient jdbc, ProjectService projects) {
        this.jdbc = jdbc;
        this.projects = projects;
    }

    @Transactional
    public String submit(String slug, Category category, String title, String content, String contactEmail,
                         ReleaseContext release, List<AttachmentUpload> attachments) {
        String description = content == null ? "" : content;
        if (description.isBlank() && attachments.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请填写详细说明或上传附件。");
        }
        var generatedKey = new GeneratedKeyHolder();
        String receipt = UUID.randomUUID().toString();
        int inserted = jdbc.sql("""
                INSERT INTO feedbacks (project_id, receipt_id, category, title, content, contact_email,
                                       software_version, release_channel, system_environment, reproduction_steps)
                SELECT id, :receiptId, :category, :title, :content, :email,
                       :softwareVersion, :releaseChannel, :systemEnvironment, :reproductionSteps
                FROM projects WHERE slug = :slug AND status = 'ACTIVE'
                """)
                .param("slug", slug).param("receiptId", receipt).param("category", category.name())
                .param("title", title).param("content", description).param("email", contactEmail)
                .param("softwareVersion", release.softwareVersion()).param("releaseChannel", release.releaseChannel())
                .param("systemEnvironment", release.systemEnvironment()).param("reproductionSteps", release.reproductionSteps())
                .update(generatedKey, "id");
        if (inserted == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "反馈页面不可用。");
        }
        long feedbackId = generatedKey.getKeyAs(Number.class).longValue();
        for (AttachmentUpload attachment : attachments) {
            jdbc.sql("""
                    INSERT INTO feedback_attachments (feedback_id, file_name, byte_size, file_data)
                    VALUES (:feedbackId, :name, :size, :data)
                    """)
                    .param("feedbackId", feedbackId).param("name", attachment.name())
                    .param("size", attachment.bytes().length).param("data", attachment.bytes()).update();
        }
        return receipt;
    }

    FeedbackPage list(String email, long projectId, int page, int size, VersionFilter filter) {
        projects.requireOwner(email, projectId);
        var query = jdbc.sql("""
                SELECT f.id, f.receipt_id, f.category, f.title, f.status, f.created_at, f.software_version
                FROM feedbacks f JOIN projects p ON p.id = f.project_id
                JOIN users u ON u.id = p.owner_id
                WHERE f.project_id = :projectId AND u.email = :email
                """ + filter.condition() + " ORDER BY f.created_at DESC, f.id DESC LIMIT :limit OFFSET :offset")
                .param("projectId", projectId).param("email", email)
                .param("limit", size + 1).param("offset", (long) page * size);
        if (filter.mode() == VersionMode.EXACT) {
            query.param("version", filter.version());
        }
        List<Summary> results = query.query(Summary.class).list();
        boolean hasNext = results.size() > size;
        return new FeedbackPage(hasNext ? results.subList(0, size) : results, page, size, hasNext);
    }

    List<String> versions(String email, long projectId) {
        projects.requireOwner(email, projectId);
        return jdbc.sql("""
                SELECT DISTINCT f.software_version
                FROM feedbacks f JOIN projects p ON p.id = f.project_id
                JOIN users u ON u.id = p.owner_id
                WHERE f.project_id = :projectId AND u.email = :email AND f.software_version IS NOT NULL
                ORDER BY f.software_version
                """).param("projectId", projectId).param("email", email).query(String.class).list();
    }

    DetailWithContext detail(String email, long projectId, long feedbackId) {
        return jdbc.sql("""
                SELECT f.id, f.receipt_id, f.category, f.title, f.content, f.contact_email, f.status, f.created_at,
                       f.software_version, f.release_channel, f.system_environment, f.reproduction_steps, f.issue_group_id
                FROM feedbacks f JOIN projects p ON p.id = f.project_id
                JOIN users u ON u.id = p.owner_id
                WHERE f.project_id = :projectId AND f.id = :feedbackId AND u.email = :email
                """)
                .param("projectId", projectId).param("feedbackId", feedbackId).param("email", email)
                .query(DetailWithContext.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到该反馈。"));
    }

    List<AttachmentSummary> attachments(long feedbackId) {
        return jdbc.sql("""
                SELECT id, file_name, byte_size FROM feedback_attachments
                WHERE feedback_id = :feedbackId ORDER BY id
                """).param("feedbackId", feedbackId).query(AttachmentSummary.class).list();
    }

    AttachmentFile attachment(String email, long projectId, long feedbackId, long attachmentId) {
        return jdbc.sql("""
                SELECT a.file_name, a.file_data FROM feedback_attachments a
                JOIN feedbacks f ON f.id = a.feedback_id
                JOIN projects p ON p.id = f.project_id
                JOIN users u ON u.id = p.owner_id
                WHERE p.id = :projectId AND f.id = :feedbackId AND a.id = :attachmentId AND u.email = :email
                """)
                .param("projectId", projectId).param("feedbackId", feedbackId)
                .param("attachmentId", attachmentId).param("email", email)
                .query((row, number) -> new AttachmentFile(row.getString("file_name"), row.getBytes("file_data")))
                .optional().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到该附件。"));
    }

    Stream<Detail> exportRows(String email, long projectId) {
        return jdbc.sql("""
                SELECT f.id, f.receipt_id, f.category, f.title, f.content, f.contact_email, f.status, f.created_at
                FROM feedbacks f JOIN projects p ON p.id = f.project_id
                JOIN users u ON u.id = p.owner_id
                WHERE f.project_id = :projectId AND u.email = :email
                ORDER BY f.created_at DESC, f.id DESC
                """).param("projectId", projectId).param("email", email).query(Detail.class).stream();
    }

    void requireOwner(String email, long projectId) {
        projects.requireOwner(email, projectId);
    }

    record AttachmentSummary(long id, String fileName, int byteSize) {}
    record AttachmentFile(String fileName, byte[] bytes) {}

    public enum Category { BUG, FEATURE_REQUEST, SUGGESTION, OTHER }

    enum VersionMode { ALL, MISSING, EXACT }

    record VersionFilter(VersionMode mode, String version) {
        String condition() {
            return switch (mode) {
                case ALL -> "";
                case MISSING -> " AND f.software_version IS NULL";
                case EXACT -> " AND f.software_version = :version";
            };
        }
    }

    record ReleaseContext(String softwareVersion, String releaseChannel,
                          String systemEnvironment, String reproductionSteps) {}

    public record Summary(long id, String receiptId, String category, String title, String status,
                          LocalDateTime createdAt, String softwareVersion) {}

    public record Detail(long id, String receiptId, String category, String title, String content,
                         String contactEmail, String status, LocalDateTime createdAt) {}

    public record DetailWithContext(long id, String receiptId, String category, String title, String content,
                                    String contactEmail, String status, LocalDateTime createdAt,
                                    String softwareVersion, String releaseChannel,
                                    String systemEnvironment, String reproductionSteps, Long issueGroupId) {}

    public record FeedbackPage(List<Summary> items, int page, int size, boolean hasNext) {}
}
