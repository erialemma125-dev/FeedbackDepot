package com.feedbackhub.feedback;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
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
        String id = feedbacks.submit(slug, input.category(), input.title(), input.content(), input.contactEmail(), List.of());
        return new Receipt(id);
    }

    @PostMapping(path = "/api/v1/public/projects/{slug}/feedbacks", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    Receipt submitWithAttachments(@PathVariable String slug, @Valid @ModelAttribute Submission input,
                                  @RequestParam(name = "attachments", required = false) List<MultipartFile> files) {
        String id = feedbacks.submit(slug, input.category(), input.title(), input.content(), input.contactEmail(),
                AttachmentUpload.read(files));
        return new Receipt(id);
    }

    @GetMapping("/api/v1/projects/{projectId}/feedbacks")
    FeedbackService.FeedbackPage list(Principal user, @PathVariable long projectId,
                                      @RequestParam(defaultValue = "0") @Min(0) int page,
                                      @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return feedbacks.list(user.getName(), projectId, page, size);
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

    record FeedbackDetail(@JsonUnwrapped FeedbackService.Detail feedback,
                          List<FeedbackService.AttachmentSummary> attachments) {}

    record Submission(@NotNull FeedbackService.Category category,
                      @NotBlank @Size(max = 120) String title,
                      @Size(max = 5000) String content,
                      @Email @Size(max = 254) String contactEmail) {
        Submission {
            title = title == null ? null : title.strip();
            content = content == null ? null : content.strip();
            contactEmail = contactEmail == null || contactEmail.isBlank() ? null : contactEmail.strip();
        }
    }

    record Receipt(String receiptId) {}
}
