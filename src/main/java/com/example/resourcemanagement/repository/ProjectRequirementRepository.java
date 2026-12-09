package com.example.resourcemanagement.repository;

import com.example.resourcemanagement.entity.ProjectRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ProjectRequirementRepository extends JpaRepository<ProjectRequirement, Long> {
    List<ProjectRequirement> findByProjectIdOrderBySkillNameAsc(Long projectId);
    Optional<ProjectRequirement> findByIdAndProjectId(Long id, Long projectId);
    boolean existsByProjectIdAndSkillId(Long projectId, Long skillId);
    boolean existsByProjectIdAndSkillIdAndIdNot(Long projectId, Long skillId, Long id);
}
