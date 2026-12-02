package com.ziggiz.backend.controller;

import com.ziggiz.backend.config.JwtUtil;
import com.ziggiz.backend.dto.AuthRequest;
import com.ziggiz.backend.dto.AuthResponse;
import com.ziggiz.backend.model.Role;
import com.ziggiz.backend.model.User;
import com.ziggiz.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthControllerTest {

    private static final String PASSWORD = "s3cret-admin";

    @Mock
    private UserRepository userRepository;

    @Mock
    private JwtUtil jwtUtil;

    @InjectMocks
    private AuthController authController;

    private User admin;

    @BeforeEach
    void setUp() {
        admin = User.builder()
                .id(9L)
                .fullName("Admin")
                .email("admin@ziggiz.com")
                .password(new BCryptPasswordEncoder().encode(PASSWORD))
                .role(Role.ADMIN)
                .build();
    }

    @Test
    @DisplayName("valid admin credentials return a JWT")
    void login_whenAdminCredentialsAreValid_returnsToken() {
        when(userRepository.findByEmail("admin@ziggiz.com")).thenReturn(Optional.of(admin));
        when(jwtUtil.generateToken(9L, "admin@ziggiz.com", "ADMIN")).thenReturn("jwt-token");

        ResponseEntity<Map<String, Object>> response =
                authController.login(new AuthRequest("admin@ziggiz.com", PASSWORD));

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(Boolean.TRUE, response.getBody().get("ok"));
        AuthResponse user = (AuthResponse) response.getBody().get("user");
        assertEquals("jwt-token", user.getToken());
        assertEquals("ADMIN", user.getRole());
        assertEquals("admin@ziggiz.com", user.getEmail());
    }

    @Test
    @DisplayName("a wrong password is rejected")
    void login_whenPasswordIsWrong_returns401() {
        when(userRepository.findByEmail("admin@ziggiz.com")).thenReturn(Optional.of(admin));

        ResponseEntity<Map<String, Object>> response =
                authController.login(new AuthRequest("admin@ziggiz.com", "wrong-password"));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertEquals(Boolean.FALSE, response.getBody().get("ok"));
        verifyNoInteractions(jwtUtil);
    }

    @Test
    @DisplayName("a plaintext password can never authenticate")
    void login_whenStoredPasswordIsNotBcrypt_returns401() {
        admin.setPassword(PASSWORD);
        when(userRepository.findByEmail("admin@ziggiz.com")).thenReturn(Optional.of(admin));

        ResponseEntity<Map<String, Object>> response =
                authController.login(new AuthRequest("admin@ziggiz.com", PASSWORD));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        verifyNoInteractions(jwtUtil);
    }

    @Test
    @DisplayName("a non-admin account cannot use the admin login")
    void login_whenRoleIsClient_returns401() {
        admin.setRole(Role.CLIENT);
        when(userRepository.findByEmail("admin@ziggiz.com")).thenReturn(Optional.of(admin));

        ResponseEntity<Map<String, Object>> response =
                authController.login(new AuthRequest("admin@ziggiz.com", PASSWORD));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertFalse((Boolean) response.getBody().get("ok"));
        verifyNoInteractions(jwtUtil);
    }

    @Test
    @DisplayName("an unknown email is rejected")
    void login_whenEmailUnknown_returns401() {
        when(userRepository.findByEmail("nobody@example.com")).thenReturn(Optional.empty());

        ResponseEntity<Map<String, Object>> response =
                authController.login(new AuthRequest("nobody@example.com", PASSWORD));

        assertEquals(HttpStatus.UNAUTHORIZED, response.getStatusCode());
        assertTrue(response.getBody().containsKey("error"));
        verifyNoInteractions(jwtUtil);
    }
}
