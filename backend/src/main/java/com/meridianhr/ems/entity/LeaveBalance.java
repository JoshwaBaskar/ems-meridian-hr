package com.meridianhr.ems.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "leave_balances")
public class LeaveBalance {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "employee_id", nullable = false)
    private Long employeeId;

    @Column(nullable = false)
    private int year;

    @Column(name = "casual_total") private int casualTotal = 12;
    @Column(name = "casual_used") private int casualUsed = 0;
    @Column(name = "sick_total") private int sickTotal = 10;
    @Column(name = "sick_used") private int sickUsed = 0;
    @Column(name = "earned_total") private int earnedTotal = 18;
    @Column(name = "earned_used") private int earnedUsed = 0;
    @Column(name = "unpaid_used") private int unpaidUsed = 0;

    public Long getId() { return id; }
    public Long getEmployeeId() { return employeeId; }
    public void setEmployeeId(Long employeeId) { this.employeeId = employeeId; }
    public int getYear() { return year; }
    public void setYear(int year) { this.year = year; }
    public int getCasualTotal() { return casualTotal; }
    public int getCasualUsed() { return casualUsed; }
    public void setCasualUsed(int casualUsed) { this.casualUsed = casualUsed; }
    public int getSickTotal() { return sickTotal; }
    public int getSickUsed() { return sickUsed; }
    public void setSickUsed(int sickUsed) { this.sickUsed = sickUsed; }
    public int getEarnedTotal() { return earnedTotal; }
    public int getEarnedUsed() { return earnedUsed; }
    public void setEarnedUsed(int earnedUsed) { this.earnedUsed = earnedUsed; }
    public int getUnpaidUsed() { return unpaidUsed; }
    public void setUnpaidUsed(int unpaidUsed) { this.unpaidUsed = unpaidUsed; }
}
