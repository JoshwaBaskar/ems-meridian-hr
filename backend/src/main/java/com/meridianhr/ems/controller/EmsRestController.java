package com.meridianhr.ems.controller;

import com.meridianhr.ems.dto.ApiDtos.*;
import com.meridianhr.ems.entity.UserAccount;
import com.meridianhr.ems.repository.UserRepository;
import com.meridianhr.ems.security.JwtService;
import com.meridianhr.ems.service.EmployeeService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class EmsRestController {
    private final EmployeeService employeeService;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public EmsRestController(
        EmployeeService employeeService,
        UserRepository userRepository,
        PasswordEncoder passwordEncoder,
        JwtService jwtService
    ) {
        this.employeeService = employeeService;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/auth/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest req) {
        UserAccount user = userRepository.findByEmailIgnoreCase(req.email())
            .orElseThrow(() -> new IllegalArgumentException("Invalid email or password."));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid email or password."));
        }
        String token = jwtService.generateToken(user);
        return ResponseEntity.ok(new AuthResponse(token, Map.of(
            "id", user.getId(),
            "email", user.getEmail(),
            "role", user.getRole().name(),
            "employeeId", user.getEmployeeId()
        )));
    }

    @GetMapping("/employees")
    public Page<EmployeeDto> listEmployees(@RequestParam(required = false) String search, Pageable pageable) {
        return employeeService.listEmployees(search, pageable);
    }

    @PostMapping("/employees")
    @PreAuthorize("hasAnyRole('ADMIN', 'HR')")
    public ResponseEntity<EmployeeDto> createEmployee(@Valid @RequestBody EmployeeCreateRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(employeeService.createEmployee(req));
    }
}
