package com.feedbackhub.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService implements UserDetailsService {
    private final JdbcClient jdbc;
    private final PasswordEncoder encoder;

    AccountService(JdbcClient jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    long register(String email, String password) {
        if (password.length() < 8 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "密码至少 8 个字符，且不能超过 72 字节。");
        }
        var key = new GeneratedKeyHolder();
        try {
            jdbc.sql("INSERT INTO users (email, password_hash) VALUES (:email, :hash)")
                    .param("email", normalize(email))
                    .param("hash", encoder.encode(password))
                    .update(key, "id");
        } catch (DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该邮箱已注册。");
        }
        return key.getKeyAs(Number.class).longValue();
    }

    @Override
    public UserDetails loadUserByUsername(String email) {
        return jdbc.sql("SELECT email, password_hash FROM users WHERE email = :email")
                .param("email", normalize(email))
                .query((row, number) -> User.withUsername(row.getString("email"))
                        .password(row.getString("password_hash"))
                        .roles("DEVELOPER").build())
                .optional()
                .orElseThrow(() -> new UsernameNotFoundException("Account unavailable"));
    }

    private static String normalize(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }
}
