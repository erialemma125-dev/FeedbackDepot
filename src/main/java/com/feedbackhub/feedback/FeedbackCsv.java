package com.feedbackhub.feedback;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.util.stream.Stream;

final class FeedbackCsv {
    private FeedbackCsv() {}

    static void write(OutputStream output, Stream<FeedbackService.Detail> rows) throws IOException {
        var writer = new BufferedWriter(new OutputStreamWriter(output, StandardCharsets.UTF_8));
        try (rows) {
            writer.write("\uFEFF反馈编号,类型,标题,详细说明,联系邮箱,状态,提交时间 (UTC)\r\n");
            var iterator = rows.iterator();
            while (iterator.hasNext()) {
                var row = iterator.next();
                writer.write(String.join(",", cell(row.receiptId()), cell(categoryLabel(row.category())),
                        cell(row.title()), cell(row.content()), cell(row.contactEmail()), cell(row.status()),
                        cell(row.createdAt().toString())));
                writer.write("\r\n");
            }
            writer.flush();
        }
    }

    private static String categoryLabel(String category) {
        return "BUG".equals(category) ? "软件问题" : "功能需求或建议";
    }

    private static String cell(String value) {
        if (value == null) value = "";
        String stripped = value.stripLeading();
        if (!value.isEmpty() && ("\t\r\n".indexOf(value.charAt(0)) >= 0
                || (!stripped.isEmpty() && "=+-@＝＋－＠".indexOf(stripped.charAt(0)) >= 0))) {
            value = "'" + value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }
}
