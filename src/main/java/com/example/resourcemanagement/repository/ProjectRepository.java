package com.example.resourcemanagement.repository;

import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface ProjectRepository extends JpaRepository<Project, Long> {
    Optional<Project> findByCode(String code);
    Page<Project> findByStatus(ProjectStatus status, Pageable pageable);
    Page<Project> findByNameContainingIgnoreCase(String name, Pageable pageable);
    Page<Project> findByNameContainingIgnoreCaseAndStatus(String name, ProjectStatus status, Pageable pageable);
    boolean existsByCode(String code);
    boolean existsByCodeIgnoreCase(String code);
    boolean existsByCodeIgnoreCaseAndIdNot(String code, Long id);
    long countByStatus(ProjectStatus status);
}
