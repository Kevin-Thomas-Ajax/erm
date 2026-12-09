package com.example.resourcemanagement.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "allocation", indexes = {
        @Index(name = "idx_allocation_employee_dates_status", columnList = "employee_id, start_date, end_date, status"),
        @Index(name = "idx_allocation_project", columnList = "project_id")
})
@Getter @Setter @NoArgsConstructor
public class Allocation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @NotNull @DecimalMin(value = "0.00", inclusive = false) @DecimalMax("100.00") @Digits(integer = 3, fraction = 2)
    @Column(name = "allocation_percentage", nullable = false, precision = 5, scale = 2)
    private BigDecimal allocationPercentage;

    @NotNull @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @NotNull @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private AllocationStatus status = AllocationStatus.ACTIVE;
}
