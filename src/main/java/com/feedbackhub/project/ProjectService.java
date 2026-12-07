package com.feedbackhub.project;

import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProjectService {
    private final JdbcClient jdbc;

    ProjectService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Project> list(String email) {
        return jdbc.sql("""
                SELECT p.id, p.name, p.description, p.slug, p.status
                FROM projects p JOIN users u ON u.id = p.owner_id
                WHERE u.email = :email ORDER BY p.id DESC
                """)
                .param("email", email)
                .query(Project.class).list();
    }

    Project create(String email, String name, String description) {
        String slug = UUID.randomUUID().toString();
        int inserted = jdbc.sql("""
                INSERT INTO projects (owner_id, name, description, slug)
                SELECT id, :name, :description, :slug FROM users WHERE email = :email
                """)
                .param("email", email)
                .param("name", name)
                .param("description", description)
                .param("slug", slug)
                .update();

        if (inserted == 0) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return jdbc.sql("SELECT id, name, description, slug, status FROM projects WHERE slug = :slug")
                .param("slug", slug)
                .query(Project.class).single();
    }

    public void requireOwner(String email, long projectId) {
        boolean exists = jdbc.sql("""
                SELECT 1 FROM projects p JOIN users u ON u.id = p.owner_id
                WHERE p.id = :projectId AND u.email = :email
                """)
                .param("projectId", projectId).param("email", email)
                .query(Integer.class).optional().isPresent();
        if (!exists) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "找不到该项目。");
        }
    }

    List<DirectoryProject> publicDirectory() {
        return jdbc.sql("""
                SELECT name, slug FROM projects WHERE status = 'ACTIVE'
                ORDER BY name, id
                """).query(DirectoryProject.class).list();
    }

    PublicProject findPublic(String slug) {
        return jdbc.sql("""
                SELECT name, description FROM projects
                WHERE slug = :slug AND status = 'ACTIVE'
                """)
                .param("slug", slug).query(PublicProject.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "反馈页面不可用。"));
    }

    public record Project(long id, String name, String description, String slug, String status) {}
    public record DirectoryProject(String name, String slug) {}
    public record PublicProject(String name, String description) {}
}
