package com.feedbackhub.feedback;

import com.feedbackhub.project.ProjectService;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.server.ResponseStatusException;

@Service
public class IssueGroupService {
    private final JdbcClient jdbc;
    private final ProjectService projects;

    IssueGroupService(JdbcClient jdbc, ProjectService projects) {
        this.jdbc = jdbc;
        this.projects = projects;
    }

    @Transactional(readOnly = true)
    public Page list(String email, long projectId, int page, int size) {
        projects.requireOwner(email, projectId);
        var rows = jdbc.sql("""
                SELECT id, title FROM feedback_issue_groups WHERE project_id = :projectId
                ORDER BY id DESC LIMIT :limit OFFSET :offset
                """).param("projectId", projectId).param("limit", size + 1)
                .param("offset", (long) page * size).query(GroupTitle.class).list();
        boolean hasNext = rows.size() > size;
        var visible = hasNext ? rows.subList(0, size) : rows;
        if (visible.isEmpty()) {
            return new Page(List.of(), page, size, false);
        }

        var stats = new HashMap<Long, GroupStats>();
        jdbc.sql("""
                SELECT issue_group_id, software_version, COUNT(*) AS feedback_count
                FROM feedbacks WHERE project_id = :projectId AND issue_group_id IN (:groupIds)
                GROUP BY issue_group_id, software_version
                """).param("projectId", projectId).param("groupIds", visible.stream().map(GroupTitle::id).toList())
                .query(VersionCount.class).list()
                .forEach(count -> stats.computeIfAbsent(count.issueGroupId(), ignored -> new GroupStats()).add(count));

        var items = visible.stream().map(group -> {
            var counts = stats.get(group.id());
            return counts == null ? new Summary(group.id(), group.title(), 0, List.of())
                    : new Summary(group.id(), group.title(), counts.total, counts.versions.stream().sorted().toList());
        }).toList();
        return new Page(items, page, size, hasNext);
    }

    @Transactional(readOnly = true)
    public Detail detail(String email, long projectId, long groupId) {
        projects.requireOwner(email, projectId);
        return loadDetail(projectId, groupId);
    }

    @Transactional
    public Detail create(String email, long projectId, long feedbackId, String title, String notes) {
        projects.requireOwner(email, projectId);
        if (lockMembership(projectId, feedbackId).issueGroupId() != null) {
            throw membershipConflict();
        }
        var key = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO feedback_issue_groups (project_id, title, triage_notes)
                VALUES (:projectId, :title, :notes)
                """).param("projectId", projectId).param("title", title).param("notes", notes).update(key, "id");
        long groupId = key.getKeyAs(Number.class).longValue();
        assign(projectId, feedbackId, groupId);
        return loadDetail(projectId, groupId);
    }

    @Transactional
    public void update(String email, long projectId, long groupId, String title, String notes) {
        projects.requireOwner(email, projectId);
        requireGroup(projectId, groupId);
        jdbc.sql("""
                UPDATE feedback_issue_groups SET title = :title, triage_notes = :notes
                WHERE project_id = :projectId AND id = :groupId
                """).param("projectId", projectId).param("groupId", groupId)
                .param("title", title).param("notes", notes).update();
    }

    @Transactional
    public void addMember(String email, long projectId, long groupId, long feedbackId) {
        projects.requireOwner(email, projectId);
        requireGroup(projectId, groupId);
        var membership = lockMembership(projectId, feedbackId);
        if (membership.issueGroupId() == null) {
            assign(projectId, feedbackId, groupId);
        } else if (membership.issueGroupId() != groupId) {
            throw membershipConflict();
        }
    }

    @Transactional
    public void removeMember(String email, long projectId, long groupId, long feedbackId) {
        projects.requireOwner(email, projectId);
        requireGroup(projectId, groupId);
        var membership = lockMembership(projectId, feedbackId);
        if (membership.issueGroupId() != null) {
            if (membership.issueGroupId() != groupId) {
                throw membershipConflict();
            }
            assign(projectId, feedbackId, null);
        }
    }

    private Detail loadDetail(long projectId, long groupId) {
        var group = requireGroup(projectId, groupId);
        List<Member> members = jdbc.sql("""
                SELECT id, title, receipt_id, software_version, created_at
                FROM feedbacks WHERE project_id = :projectId AND issue_group_id = :groupId
                ORDER BY created_at DESC, id DESC
                """).param("projectId", projectId).param("groupId", groupId).query(Member.class).list();
        var versions = members.stream().map(Member::softwareVersion).filter(Objects::nonNull).distinct().sorted().toList();
        return new Detail(group.id(), group.title(), members.size(), versions, group.triageNotes(), members);
    }

    private GroupRow requireGroup(long projectId, long groupId) {
        return jdbc.sql("""
                SELECT id, title, triage_notes FROM feedback_issue_groups
                WHERE project_id = :projectId AND id = :groupId
                """).param("projectId", projectId).param("groupId", groupId).query(GroupRow.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到该问题组。"));
    }

    private Membership lockMembership(long projectId, long feedbackId) {
        return jdbc.sql("""
                SELECT issue_group_id FROM feedbacks
                WHERE project_id = :projectId AND id = :feedbackId FOR UPDATE
                """).param("projectId", projectId).param("feedbackId", feedbackId).query(Membership.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到该反馈。"));
    }

    private void assign(long projectId, long feedbackId, Long groupId) {
        jdbc.sql("""
                UPDATE feedbacks SET issue_group_id = :groupId
                WHERE project_id = :projectId AND id = :feedbackId
                """).param("groupId", groupId).param("projectId", projectId).param("feedbackId", feedbackId).update();
    }

    private static ErrorResponseException membershipConflict() {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "该反馈已归入问题组，请刷新后查看。");
        problem.setProperty("code", "FEEDBACK_ALREADY_GROUPED");
        return new ErrorResponseException(HttpStatus.CONFLICT, problem, null);
    }

    private static final class GroupStats {
        private long total;
        private final List<String> versions = new ArrayList<>();

        void add(VersionCount count) {
            total += count.feedbackCount();
            if (count.softwareVersion() != null) {
                versions.add(count.softwareVersion());
            }
        }
    }

    private record GroupTitle(long id, String title) {}
    private record GroupRow(long id, String title, String triageNotes) {}
    private record Membership(Long issueGroupId) {}
    private record VersionCount(long issueGroupId, String softwareVersion, long feedbackCount) {}

    public record Summary(long id, String title, long feedbackCount, List<String> affectedVersions) {}
    public record Member(long id, String title, String receiptId, String softwareVersion, LocalDateTime createdAt) {}
    public record Detail(long id, String title, long feedbackCount, List<String> affectedVersions,
                         String triageNotes, List<Member> members) {}
    public record Page(List<Summary> items, int page, int size, boolean hasNext) {}
}
