package com.feedbackhub.feedback;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

record AttachmentUpload(String name, byte[] bytes) {
    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10};
    private static final byte[] JPEG = {(byte) 0xff, (byte) 0xd8, (byte) 0xff};

    static List<AttachmentUpload> read(List<MultipartFile> uploads) {
        if (uploads == null) return List.of();
        if (uploads.size() > 3) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "每条反馈最多上传 3 个附件。");
        }
        return uploads.stream().map(AttachmentUpload::readFile).toList();
    }

    private static AttachmentUpload readFile(MultipartFile file) {
        if (file.getSize() > 2 * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "每个附件最多 2 MB。");
        }
        String original = file.getOriginalFilename();
        String path = original == null ? "" : original.replace('\\', '/');
        String name = path.substring(path.lastIndexOf('/') + 1).strip();
        if (file.isEmpty() || name.isEmpty() || name.length() > 180
                || name.codePoints().anyMatch(c -> Character.isISOControl(c) || Character.getType(c) == Character.FORMAT)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请检查附件名称和内容。");
        }

        String suffix = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException error) {
            throw new UncheckedIOException(error);
        }
        boolean allowed = name.lastIndexOf('.') > 0 && switch (suffix) {
            case "png" -> startsWith(bytes, PNG);
            case "jpg", "jpeg" -> startsWith(bytes, JPEG);
            case "log", "txt" -> isUtf8Text(bytes);
            default -> false;
        };
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "附件须为 PNG、JPEG 或 UTF-8 格式的 LOG、TXT 文件。");
        }
        return new AttachmentUpload(name, bytes);
    }

    private static boolean startsWith(byte[] bytes, byte[] signature) {
        return bytes.length > signature.length && Arrays.equals(bytes, 0, signature.length, signature, 0, signature.length);
    }

    private static boolean isUtf8Text(byte[] bytes) {
        for (byte value : bytes) {
            if (value == 0) return false;
        }
        try {
            StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(bytes));
            return true;
        } catch (CharacterCodingException error) {
            return false;
        }
    }
}
