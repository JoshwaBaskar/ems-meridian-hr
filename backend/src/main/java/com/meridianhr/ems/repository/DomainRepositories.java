package com.meridianhr.ems.repository;

import com.meridianhr.ems.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DomainRepositories {
    interface DepartmentRepository extends JpaRepository<Department, Long> {}
    interface DesignationRepository extends JpaRepository<Designation, Long> {
        List<Designation> findByDepartmentId(Long departmentId);
    }
    interface AttendanceRepository extends JpaRepository<AttendanceRecord, Long> {
        Optional<AttendanceRecord> findByEmployeeIdAndWorkDate(Long employeeId, LocalDate workDate);
    }
    interface LeaveRepository extends JpaRepository<LeaveRequest, Long> {
        List<LeaveRequest> findByEmployeeIdOrderByIdDesc(Long employeeId);
    }
    interface LeaveBalanceRepository extends JpaRepository<LeaveBalance, Long> {
        Optional<LeaveBalance> findByEmployeeIdAndYear(Long employeeId, int year);
    }
    interface PayrollRepository extends JpaRepository<PayrollRecord, Long> {
        List<PayrollRecord> findByEmployeeIdOrderByPayYearDescPayMonthDesc(Long employeeId);
    }
    interface AuditLogRepository extends JpaRepository<AuditLog, Long> {}
}
