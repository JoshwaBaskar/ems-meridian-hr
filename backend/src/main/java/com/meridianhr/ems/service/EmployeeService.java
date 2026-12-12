package com.meridianhr.ems.service;

import com.meridianhr.ems.dto.ApiDtos.EmployeeCreateRequest;
import com.meridianhr.ems.dto.ApiDtos.EmployeeDto;
import com.meridianhr.ems.entity.Department;
import com.meridianhr.ems.entity.Designation;
import com.meridianhr.ems.entity.Employee;
import com.meridianhr.ems.mapper.EmployeeMapper;
import com.meridianhr.ems.repository.DomainRepositories.DepartmentRepository;
import com.meridianhr.ems.repository.DomainRepositories.DesignationRepository;
import com.meridianhr.ems.repository.EmployeeRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Year;

@Service
public class EmployeeService {
    private final EmployeeRepository employeeRepository;
    private final DepartmentRepository departmentRepository;
    private final DesignationRepository designationRepository;
    private final EmployeeMapper employeeMapper;

    public EmployeeService(
        EmployeeRepository employeeRepository,
        DepartmentRepository departmentRepository,
        DesignationRepository designationRepository,
        EmployeeMapper employeeMapper
    ) {
        this.employeeRepository = employeeRepository;
        this.departmentRepository = departmentRepository;
        this.designationRepository = designationRepository;
        this.employeeMapper = employeeMapper;
    }

    @Transactional(readOnly = true)
    public Page<EmployeeDto> listEmployees(String search, Pageable pageable) {
        if (search != null && !search.isBlank()) {
            return employeeRepository
                .findByFullNameContainingIgnoreCaseOrEmployeeCodeContainingIgnoreCaseOrEmailContainingIgnoreCase(
                    search, search, search, pageable
                )
                .map(employeeMapper::toDto);
        }
        return employeeRepository.findAll(pageable).map(employeeMapper::toDto);
    }

    @Transactional
    public EmployeeDto createEmployee(EmployeeCreateRequest req) {
        if (employeeRepository.existsByEmailIgnoreCase(req.email())) {
            throw new IllegalArgumentException("An employee with this email already exists.");
        }
        Department dept = departmentRepository.findById(req.departmentId())
            .orElseThrow(() -> new IllegalArgumentException("Department not found."));
        Designation desig = designationRepository.findById(req.designationId())
            .orElseThrow(() -> new IllegalArgumentException("Designation not found."));

        Employee emp = new Employee();
        emp.setEmployeeCode(String.format("EMP-%d-%04d", Year.now().getValue(), employeeRepository.count() + 1));
        emp.setFullName(req.fullName().trim());
        emp.setEmail(req.email().trim().toLowerCase());
        emp.setPhone(req.phone() != null ? req.phone() : "");
        emp.setAddress(req.address() != null ? req.address() : "");
        emp.setDepartment(dept);
        emp.setDesignation(desig);
        emp.setJoiningDate(req.joiningDate());
        emp.setBaseSalary(req.baseSalary() != null ? req.baseSalary() : BigDecimal.ZERO);

        return employeeMapper.toDto(employeeRepository.save(emp));
    }

    public BigDecimal computeNetSalary(BigDecimal basic, BigDecimal allowances, BigDecimal bonus, BigDecimal deductions, BigDecimal tax) {
        return basic.add(allowances).add(bonus).subtract(deductions).subtract(tax);
    }
}
