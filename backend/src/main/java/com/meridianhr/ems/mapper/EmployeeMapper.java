package com.meridianhr.ems.mapper;

import com.meridianhr.ems.dto.ApiDtos.EmployeeDto;
import com.meridianhr.ems.entity.Employee;
import org.springframework.stereotype.Component;

@Component
public class EmployeeMapper {
    public EmployeeDto toDto(Employee e) {
        return new EmployeeDto(
            e.getId(),
            e.getEmployeeCode(),
            e.getFullName(),
            e.getEmail(),
            e.getDepartment() != null ? e.getDepartment().getName() : null,
            e.getDesignation() != null ? e.getDesignation().getTitle() : null,
            e.getStatus().name(),
            e.getJoiningDate(),
            e.getBaseSalary()
        );
    }
}
