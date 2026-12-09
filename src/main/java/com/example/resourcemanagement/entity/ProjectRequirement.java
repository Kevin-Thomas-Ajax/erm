package com.example.resourcemanagement.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "project_requirement", uniqueConstraints = @UniqueConstraint(name = "uk_project_requirement_skill", columnNames = {"project_id", "skill_id"}),
        indexes = @Index(name = "idx_project_requirement_skill", columnList = "skill_id"))
@Getter @Setter @NoArgsConstructor
public class ProjectRequirement {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "project_id", nullable = false)
    private Project project;

    @NotNull @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @NotNull @Min(1) @Max(5) @Column(name = "minimum_proficiency", nullable = false)
    private Integer minimumProficiency;

    @NotNull @Min(1) @Column(name = "required_count", nullable = false)
    private Integer requiredCount = 1;
}
