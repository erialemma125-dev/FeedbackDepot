package com.feedbackhub.feedback;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.security.Principal;
import org.hibernate.validator.constraints.CodePointLength;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/projects/{projectId}/issue-groups")
public class IssueGroupController {
    private final IssueGroupService groups;

    IssueGroupController(IssueGroupService groups) {
        this.groups = groups;
    }

    @GetMapping
    IssueGroupService.Page list(Principal user, @PathVariable long projectId,
                                @RequestParam(defaultValue = "0") @Min(0) int page,
                                @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return groups.list(user.getName(), projectId, page, size);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    IssueGroupService.Detail create(Principal user, @PathVariable long projectId, @Valid @RequestBody NewGroup input) {
        return groups.create(user.getName(), projectId, input.feedbackId(), input.title(), input.triageNotes());
    }

    @GetMapping("/{groupId}")
    IssueGroupService.Detail detail(Principal user, @PathVariable long projectId, @PathVariable long groupId) {
        return groups.detail(user.getName(), projectId, groupId);
    }

    @PutMapping("/{groupId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void update(Principal user, @PathVariable long projectId, @PathVariable long groupId,
                @Valid @RequestBody GroupEdit input) {
        groups.update(user.getName(), projectId, groupId, input.title(), input.triageNotes());
    }

    @PutMapping("/{groupId}/members/{feedbackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void addMember(Principal user, @PathVariable long projectId, @PathVariable long groupId,
                   @PathVariable long feedbackId) {
        groups.addMember(user.getName(), projectId, groupId, feedbackId);
    }

    @DeleteMapping("/{groupId}/members/{feedbackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void removeMember(Principal user, @PathVariable long projectId, @PathVariable long groupId,
                      @PathVariable long feedbackId) {
        groups.removeMember(user.getName(), projectId, groupId, feedbackId);
    }

    private static String optionalText(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    record NewGroup(@NotBlank @CodePointLength(max = 120) String title,
                    @CodePointLength(max = 2000) String triageNotes, @NotNull @Positive Long feedbackId) {
        NewGroup {
            title = optionalText(title);
            triageNotes = optionalText(triageNotes);
        }
    }

    record GroupEdit(@NotBlank @CodePointLength(max = 120) String title,
                     @CodePointLength(max = 2000) String triageNotes) {
        GroupEdit {
            title = optionalText(title);
            triageNotes = optionalText(triageNotes);
        }
    }
}
