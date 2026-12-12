package com.meridianhr.ems.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

public class ApiDtos {
    public record LoginRequest(@Email @NotBlank String email, @NotBlank String password) {}
    public record AuthResponse(String token, Object user) {}
    public record EmployeeCreateRequest(
        @NotBlank String fullName,
        @Email @NotBlank String email,
        String phone,
        String address,
        @NotNull Long departmentId,
        @NotNull Long designationId,
        @NotNull LocalDate joiningDate,
        BigDecimal baseSalary
    ) {}
    public record EmployeeDto(
        Long id,
        String employeeCode,
        String fullName,
        String email,
        String departmentName,
        String designationTitle,
        String status,
        LocalDate joiningDate,
        BigDecimal baseSalary
    ) {}
    public record PayrollComputeRequest(
        @NotNull Long employeeId,
        int payMonth,
        int payYear,
        BigDecimal basicSalary,
        BigDecimal allowances,
        BigDecimal bonus,
        BigDecimal deductions,
        BigDecimal taxDeduction
    ) {}
}
