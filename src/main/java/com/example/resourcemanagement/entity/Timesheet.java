package com.example.resourcemanagement.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "timesheet", uniqueConstraints = @UniqueConstraint(name = "uk_timesheet_employee_task_date", columnNames = {"employee_id", "task_id", "work_date"}),
        indexes = {@Index(name = "idx_timesheet_employee_date", columnList = "employee_id, work_date"), @Index(name = "idx_timesheet_task", columnList = "task_id")})
@Getter @Setter @NoArgsConstructor
public class Timesheet {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "task_id", nullable = false)
    private Task task;

    @NotNull @PastOrPresent @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @NotNull @DecimalMin(value = "0.00", inclusive = false) @DecimalMax("24.00") @Digits(integer = 2, fraction = 2)
    @Column(name = "working_hours", nullable = false, precision = 4, scale = 2)
    private BigDecimal workingHours;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @NotNull @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private TimesheetStatus status = TimesheetStatus.APPROVED;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt = Instant.now();
}
