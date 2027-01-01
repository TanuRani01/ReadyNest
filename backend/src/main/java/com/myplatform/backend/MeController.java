package com.myplatform.backend;

import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MeController {

    private final UserRepository users;

    public MeController(UserRepository users) {
        this.users = users;
    }

    public record Me(String name, String role, int totalClasses, int attendedClasses,
            double xp, int completedSessions, int upcomingClasses) {
    }

    @GetMapping("/api/me")
    public Me me(Principal principal) {
        User u = users.findByEmail(principal.getName()).orElseThrow();
        return new Me(u.getName(), u.getRole().name(), u.getTotalClasses(),
                u.getAttendedClasses(), u.getXp(), u.getCompletedSessions(),
                u.getUpcomingClasses());
    }
}