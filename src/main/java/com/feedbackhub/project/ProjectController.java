package com.feedbackhub.project;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class ProjectController {
    private final ProjectService projects;

    ProjectController(ProjectService projects) {
        this.projects = projects;
    }

    @GetMapping("/api/v1/projects")
    List<ManagedProject> list(Principal user) {
        return projects.list(user.getName()).stream().map(ManagedProject::from).toList();
    }

    @PostMapping("/api/v1/projects")
    @ResponseStatus(HttpStatus.CREATED)
    ManagedProject create(Principal user, @RequestBody @Valid NewProject input) {
        return ManagedProject.from(projects.create(user.getName(), input.name(), input.description()));
    }

    @GetMapping("/api/v1/public/projects")
    List<ProjectService.DirectoryProject> publicDirectory() {
        return projects.publicDirectory();
    }

    @GetMapping("/api/v1/public/projects/{slug}")
    ProjectService.PublicProject getPublic(@PathVariable String slug) {
        return projects.findPublic(slug);
    }

    record NewProject(@NotBlank @Size(max = 120) String name,
                      @Size(max = 500) String description) {
        NewProject {
            name = name == null ? null : name.strip();
            description = description == null ? "" : description.strip();
        }
    }

    record ManagedProject(long id, String name, String description, String slug, String status, String feedbackUrl) {
        static ManagedProject from(ProjectService.Project project) {
            return new ManagedProject(project.id(), project.name(), project.description(), project.slug(),
                    project.status(), "/#/feedback/" + project.slug());
        }
    }
}
