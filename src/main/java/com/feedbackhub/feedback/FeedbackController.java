package com.feedbackhub.feedback;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.List;
import org.hibernate.validator.constraints.CodePointLength;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
public class FeedbackController {
    private final FeedbackService feedbacks;

    FeedbackController(FeedbackService feedbacks) {
        this.feedbacks = feedbacks;
    }

    @PostMapping(path = "/api/v1/public/projects/{slug}/feedbacks", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Receipt submit(@PathVariable String slug, @RequestBody @Valid Submission input) {
        String id = feedbacks.submit(slug, input.category(), input.title(), input.content(), input.contactEmail(),
                input.releaseContext(), List.of());
        return new Receipt(id);
    }

    @PostMapping(path = "/api/v1/public/projects/{slug}/feedbacks", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Receipt submitWithAttachments(@PathVariable String slug, @Valid @ModelAttribute Submission input,
                                  @RequestParam(name = "attachments", required = false) List<MultipartFile> files) {
        String id = feedbacks.submit(slug, input.category(), input.title(), input.content(), input.contactEmail(),
                input.releaseContext(), AttachmentUpload.read(files));
        return new Receipt(id);
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks")
    FeedbackService.FeedbackPage list(Principal user, @PathVariable long projectId,
                                      @RequestParam(defaultValue = "0") @Min(0) int page,
                                      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
                                      @RequestParam(required = false) String versionMode,
                                      @RequestParam(required = false) String version) {
        return feedbacks.list(user.getName(), projectId, page, size, versionFilter(versionMode, version));
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks/versions")
    Versions versions(Principal user, @PathVariable long projectId) {
        return new Versions(feedbacks.versions(user.getName(), projectId));
    }

    private static FeedbackService.VersionFilter versionFilter(String mode, String version) {
        FeedbackService.VersionMode filter = switch (mode == null ? "all" : mode) {
            case "all" -> FeedbackService.VersionMode.ALL;
            case "missing" -> FeedbackService.VersionMode.MISSING;
            case "exact" -> FeedbackService.VersionMode.EXACT;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "版本筛选方式无效。");
        };
        String normalized = optionalText(version);
        if (filter == FeedbackService.VersionMode.EXACT
                ? normalized == null || normalized.codePointCount(0, normalized.length()) > 64
                : version != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请检查筛选所用的软件版本。");
        }
        return new FeedbackService.VersionFilter(filter, normalized);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalidSubmission(MethodArgumentNotValidException exception) {
        var error = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "请检查字段输入。");
        error.setProperty("fieldErrors", exception.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getField).distinct().toList());
        return error;
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks/{feedbackId}")
    FeedbackDetail detail(Principal user, @PathVariable long projectId, @PathVariable long feedbackId) {
        var detail = feedbacks.detail(user.getName(), projectId, feedbackId);
        return new FeedbackDetail(detail, feedbacks.attachments(detail.id()));
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks/{feedbackId}/attachments/{attachmentId}")
    ResponseEntity<byte[]> attachment(Principal user, @PathVariable long projectId,
                                      @PathVariable long feedbackId, @PathVariable long attachmentId) {
        var file = feedbacks.attachment(user.getName(), projectId, feedbackId, attachmentId);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(file.fileName(), StandardCharsets.UTF_8).build().toString())
                .body(file.bytes());
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks/export")
    ResponseEntity<StreamingResponseBody> export(Principal user, @PathVariable long projectId) {
        String email = user.getName();
        feedbacks.requireOwner(email, projectId);
        StreamingResponseBody body = out -> FeedbackCsv.write(out, feedbacks.exportRows(email, projectId));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=feedback-" + projectId + ".csv")
                .body(body);
    }

    record FeedbackDetail(@JsonUnwrapped FeedbackService.DetailWithContext feedback,
                          List<FeedbackService.AttachmentSummary> attachments) {}

    record Submission(@NotNull FeedbackService.Category category,
                      @NotBlank @Size(max = 120) String title,
                      @Size(max = 5000) String content,
                      @Email @Size(max = 254) String contactEmail,
                      @CodePointLength(max = 64) String softwareVersion,
                      @Pattern(regexp = "STABLE|BETA|OTHER") String releaseChannel,
                      @CodePointLength(max = 200) String systemEnvironment,
                      @CodePointLength(max = 2000) String reproductionSteps) {
        Submission {
            title = title == null ? null : title.strip();
            content = content == null ? null : content.strip();
            contactEmail = optionalText(contactEmail);
            softwareVersion = optionalText(softwareVersion);
            releaseChannel = optionalText(releaseChannel);
            systemEnvironment = optionalText(systemEnvironment);
            reproductionSteps = reproductionSteps == null ? null
                    : optionalText(reproductionSteps.replace("\r\n", "\n").replace('\r', '\n'));
        }

        FeedbackService.ReleaseContext releaseContext() {
            return new FeedbackService.ReleaseContext(softwareVersion, releaseChannel, systemEnvironment, reproductionSteps);
        }
    }

    private static String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    record Versions(List<String> versions) {}
    record Receipt(String receiptId) {}
}
