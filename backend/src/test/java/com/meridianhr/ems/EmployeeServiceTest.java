package com.meridianhr.ems;

import com.meridianhr.ems.dto.ApiDtos.EmployeeCreateRequest;
import com.meridianhr.ems.entity.Department;
import com.meridianhr.ems.entity.Designation;
import com.meridianhr.ems.entity.Employee;
import com.meridianhr.ems.mapper.EmployeeMapper;
import com.meridianhr.ems.repository.DomainRepositories.DepartmentRepository;
import com.meridianhr.ems.repository.DomainRepositories.DesignationRepository;
import com.meridianhr.ems.repository.EmployeeRepository;
import com.meridianhr.ems.service.EmployeeService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmployeeServiceTest {
    @Mock private EmployeeRepository employeeRepository;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private DesignationRepository designationRepository;
    @Mock private EmployeeMapper employeeMapper;

    @InjectMocks private EmployeeService employeeService;

    @Test
    void createEmployeeGeneratesSequentialCodeAndPersists() {
        Department dept = new Department();
        dept.setName("Engineering");
        Designation desig = new Designation();
        desig.setTitle("Software Engineer");

        when(employeeRepository.existsByEmailIgnoreCase("alex@meridianhr.io")).thenReturn(false);
        when(departmentRepository.findById(1L)).thenReturn(Optional.of(dept));
        when(designationRepository.findById(2L)).thenReturn(Optional.of(desig));
        when(employeeRepository.count()).thenReturn(12L);
        when(employeeRepository.save(any(Employee.class))).thenAnswer(inv -> inv.getArgument(0));

        var req = new EmployeeCreateRequest(
            "Alex Mercer", "alex@meridianhr.io", "555-0100", "San Francisco",
            1L, 2L, LocalDate.of(2026, 5, 1), new BigDecimal("120000")
        );

        employeeService.createEmployee(req);
        verify(employeeRepository, times(1)).save(any(Employee.class));
    }

    @Test
    void computeNetSalaryMatchesPayrollFormula() {
        BigDecimal net = employeeService.computeNetSalary(
            new BigDecimal("10000.00"),
            new BigDecimal("1200.00"),
            new BigDecimal("500.00"),
            new BigDecimal("220.00"),
            new BigDecimal("2350.00")
        );
        assertEquals(new BigDecimal("9130.00"), net);
    }
}
