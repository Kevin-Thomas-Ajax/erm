package com.example.resourcemanagement.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "employee_skill", uniqueConstraints = @UniqueConstraint(name = "uk_employee_skill", columnNames = {"employee_id", "skill_id"}),
        indexes = @Index(name = "idx_employee_skill_skill", columnList = "skill_id"))
@Getter @Setter @NoArgsConstructor
public class EmployeeSkill {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "employee_id", nullable = false)
    private Employee employee;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @NotNull @Min(1) @Max(5) @Column(name = "proficiency_level", nullable = false)
    private Integer proficiencyLevel;
}
