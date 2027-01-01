package app;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.security.SecureRandom;
import java.nio.ByteBuffer;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

@SpringBootApplication
@RestController
public class App {
    static final String B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    final JdbcTemplate db;
    @Value("${app.require-code:true}") boolean requireCode;
    final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder();
    final SecureRandom random = new SecureRandom();
    final Map<String, long[]> fails = new ConcurrentHashMap<>(); // {count, first failure time}

    App(JdbcTemplate db) { this.db = db; }
    public static void main(String[] args) { SpringApplication.run(App.class, args); }

    @PostMapping(value = "/api/register", consumes = "application/json")
    ResponseEntity<?> register(@RequestBody Map<String, String> in) throws Exception {
        String email = clean(in.get("email")), name = in.getOrDefault("name", "").trim();
        if (!email.contains("@") || email.length() > 200 || name.isEmpty() || name.length() > 100 || bad(in.get("password")))
            return reply(400, "Check your name and email. Password needs 8 to 72 characters.");
        if (db.queryForObject("SELECT COUNT(*) FROM users WHERE email=? AND confirmed", Integer.class, email) > 0)
            return reply(409, "That email is already registered.");
        StringBuilder secret = new StringBuilder();
        for (int i = 0; i < 32; i++) secret.append(B32.charAt(random.nextInt(32)));
        var hash = bcrypt.encode(in.get("password"));
        if (db.update("UPDATE users SET name=?, pass=?, secret=?, last_step=0 WHERE email=?", name, hash, secret.toString(), email) == 0)
            db.update("INSERT INTO users(email,name,pass,secret) VALUES(?,?,?,?)", email, name, hash, secret.toString());
        return ResponseEntity.ok(Map.of("secret", secret.toString()));
    }

    @PostMapping(value = "/api/login", consumes = "application/json")
    ResponseEntity<?> login(@RequestBody Map<String, String> in, HttpServletRequest req) throws Exception {
        String email = clean(in.get("email"));
        if (locked(email)) return reply(429, "Too many attempts. Try again in 15 minutes.");
        var u = find(email);
        if (u == null || bad(in.get("password")) || !bcrypt.matches(in.get("password"), (String) u.get("pass"))
                || (requireCode && !useCode(u, in.get("code")))) return fail(email, "Wrong email, password or code.");
        fails.remove(email);
        db.update("UPDATE users SET confirmed=TRUE WHERE email=?", email);
        req.getSession(true);
        req.changeSessionId();
        req.getSession().setAttribute("email", email);
        return reply(200, "Logged in.");
    }

    @PostMapping(value = "/api/reset", consumes = "application/json")
    ResponseEntity<?> reset(@RequestBody Map<String, String> in) throws Exception {
        String email = clean(in.get("email"));
        if (locked(email)) return reply(429, "Too many attempts. Try again in 15 minutes.");
        if (bad(in.get("password"))) return reply(400, "Password needs 8 to 72 characters.");
        var u = find(email);
        if (u == null || !(Boolean) u.get("confirmed") || !useCode(u, in.get("code")))
            return fail(email, "Wrong email or code.");
        db.update("UPDATE users SET pass=? WHERE email=?", bcrypt.encode(in.get("password")), email);
        return reply(200, "Password changed. You can log in now.");
    }

    @PostMapping("/api/logout")
    ResponseEntity<?> logout(HttpSession s) { s.invalidate(); return reply(200, "Logged out."); }

    @GetMapping("/api/me")
    ResponseEntity<?> me(HttpSession s) {
        var email = (String) s.getAttribute("email");
        var u = email == null ? null : find(email);
        if (u == null) return reply(401, "Not logged in.");
        return ResponseEntity.ok(Map.of("name", u.get("name"), "role", "Student",
                "totalClasses", 0, "attendedClasses", 0, "xp", 0,
                "completedSessions", 0, "upcomingClasses", 0));
    }

    @Bean
    Filter protectDashboard() {
        return (request, response, chain) -> {
            var req = (HttpServletRequest) request;
            var session = req.getSession(false);
            if (req.getServletPath().toLowerCase().startsWith("/dashboard")
                    && (session == null || session.getAttribute("email") == null)) {
                ((HttpServletResponse) response).sendRedirect("/login.html");
                return;
            }
            chain.doFilter(request, response);
        };
    }

    static String clean(String s) { return s == null ? "" : s.trim().toLowerCase(); }
    static boolean bad(String p) { return p == null || p.length() < 8 || p.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72; }
    static ResponseEntity<?> reply(int status, String msg) { return ResponseEntity.status(status).body(Map.of("message", msg)); }

    Map<String, Object> find(String email) {
        var rows = db.queryForList("SELECT * FROM users WHERE email=?", email);
        return rows.isEmpty() ? null : rows.get(0);
    }

    boolean locked(String email) {
        long[] f = fails.get(email);
        if (f != null && System.currentTimeMillis() - f[1] > 900_000) { fails.remove(email); return false; }
        return f != null && f[0] >= 5;
    }

    ResponseEntity<?> fail(String email, String msg) {
        fails.computeIfAbsent(email, k -> new long[]{0, System.currentTimeMillis()})[0]++;
        return reply(401, msg);
    }

    // Authenticator app codes (TOTP): 30-second steps, one step of clock drift, each code used once
    synchronized boolean useCode(Map<String, Object> u, String code) throws Exception {
        long now = System.currentTimeMillis() / 30_000;
        for (long step = now - 1; step <= now + 1; step++) {
            if (totp((String) u.get("secret"), step).equals(code))
                return db.update("UPDATE users SET last_step=? WHERE email=? AND last_step<?", step, u.get("email"), step) == 1;
        }
        // Terminal hint when the phone and laptop clocks disagree
        for (long step = now - 120; step <= now + 120; step++)
            if (totp((String) u.get("secret"), step).equals(code))
                System.out.println("CODE HINT: phone and server differ by about " + (step - now) * 30 + " seconds");
        return false;
    }

    static String totp(String secret, long step) throws Exception {
        var key = ByteBuffer.allocate(secret.length() * 5 / 8);
        int buffer = 0, bits = 0;
        for (char c : secret.toCharArray()) {
            buffer = (buffer << 5) | B32.indexOf(c);
            bits += 5;
            if (bits >= 8) { bits -= 8; key.put((byte) (buffer >> bits)); }
        }
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(key.array(), "HmacSHA1"));
        byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
        int n = ByteBuffer.wrap(h, h[h.length - 1] & 15, 4).getInt() & 0x7fffffff;
        return String.format("%06d", n % 1_000_000);
    }
}