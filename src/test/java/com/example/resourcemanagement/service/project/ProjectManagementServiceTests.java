package com.example.resourcemanagement.service.project;

import com.example.resourcemanagement.dto.project.ProjectCreateRequest;
import com.example.resourcemanagement.dto.project.ProjectRequirementRequest;
import com.example.resourcemanagement.dto.project.ProjectUpdateRequest;
import com.example.resourcemanagement.entity.Project;
import com.example.resourcemanagement.entity.ProjectRequirement;
import com.example.resourcemanagement.entity.ProjectStatus;
import com.example.resourcemanagement.entity.Skill;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.ProjectMapper;
import com.example.resourcemanagement.repository.ProjectRepository;
import com.example.resourcemanagement.repository.ProjectRequirementRepository;
import com.example.resourcemanagement.repository.SkillRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProjectManagementServiceTests {
    @Mock ProjectRepository projectRepository;
    @Mock ProjectRequirementRepository requirementRepository;
    @Mock SkillRepository skillRepository;
    private ProjectManagementService service;

    @BeforeEach
    void setUp() {
        service = new ProjectManagementService(projectRepository, requirementRepository, skillRepository,
                new ProjectMapper());
    }

    @Test
    void createsPlannedProjectAndReturnsDto() {
        when(projectRepository.existsByCodeIgnoreCase("P-1")).thenReturn(false);
        when(projectRepository.save(any(Project.class))).thenAnswer(invocation -> {
            Project saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        var response = service.create(new ProjectCreateRequest(" P-1 ", " Apollo ", "description",
                LocalDate.of(2026, 1, 1), LocalDate.of(2026, 6, 1)));

        assertEquals(1L, response.id());
        assertEquals("P-1", response.code());
        assertEquals("Apollo", response.name());
        assertEquals(ProjectStatus.PLANNED, response.status());
        assertTrue(response.requirements().isEmpty());
    }

    @Test
    void duplicateProjectCodeIsRejected() {
        when(projectRepository.existsByCodeIgnoreCase("P-1")).thenReturn(true);
        assertThrows(ResourceConflictException.class, () -> service.create(new ProjectCreateRequest(
                "P-1", "Apollo", null, LocalDate.now(), null)));
        verify(projectRepository, never()).save(any());
    }

    @Test
    void rejectsInvalidProjectDateRange() {
        assertThrows(IllegalArgumentException.class, () -> service.create(new ProjectCreateRequest(
                "P-1", "Apollo", null, LocalDate.of(2026, 6, 1), LocalDate.of(2026, 5, 1))));
        verifyNoInteractions(projectRepository);
    }

    @Test
    void listSearchesAndReturnsStablePageMetadata() {
        var pageable = PageRequest.of(1, 2);
        Project project = project(3L, "P-3", "Apollo", ProjectStatus.ACTIVE);
        when(projectRepository.findByNameContainingIgnoreCaseAndStatus("Apollo", ProjectStatus.ACTIVE, pageable))
                .thenReturn(new PageImpl<>(List.of(project), pageable, 3));

        var result = service.list(" Apollo ", ProjectStatus.ACTIVE, pageable);

        assertEquals(1, result.number());
        assertEquals(2, result.size());
        assertEquals(3, result.totalElements());
        assertEquals(2, result.totalPages());
        assertEquals("Apollo", result.content().getFirst().name());
    }

    @Test
    void getsProjectWithSkillRequirements() {
        Project project = project(3L, "P-3", "Apollo", ProjectStatus.ACTIVE);
        ProjectRequirement requirement = requirement(project, skill(7L, "Java"), 4, 2);
        when(projectRepository.findById(3L)).thenReturn(Optional.of(project));
        when(requirementRepository.findByProjectIdOrderBySkillNameAsc(3L)).thenReturn(List.of(requirement));

        var response = service.getById(3L);

        assertEquals(1, response.requirements().size());
        assertEquals(7L, response.requirements().getFirst().skillId());
        assertEquals(2, response.requirements().getFirst().requiredCount());
    }

    @Test
    void updatesProjectAndRejectsIllegalStatusTransition() {
        Project project = project(3L, "P-3", "Apollo", ProjectStatus.PLANNED);
        when(projectRepository.findById(3L)).thenReturn(Optional.of(project));
        when(projectRepository.existsByCodeIgnoreCaseAndIdNot("P-3", 3L)).thenReturn(false);
        when(projectRepository.save(project)).thenReturn(project);
        when(requirementRepository.findByProjectIdOrderBySkillNameAsc(3L)).thenReturn(List.of());
        var request = new ProjectUpdateRequest("P-3", "Apollo 2", null, project.getStartDate(), null,
                ProjectStatus.ACTIVE);

        assertEquals(ProjectStatus.ACTIVE, service.update(3L, request).status());
        project.setStatus(ProjectStatus.COMPLETED);
        assertThrows(ResourceConflictException.class, () -> service.update(3L,
                new ProjectUpdateRequest("P-3", "Apollo 2", null, project.getStartDate(), null,
                        ProjectStatus.ACTIVE)));
    }

    @Test
    void nonexistentProjectReturnsNotFound() {
        when(projectRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class, () -> service.getById(99L));
    }

    @Test
    void addsAndUpdatesProjectRequirement() {
        Project project = project(3L, "P-3", "Apollo", ProjectStatus.PLANNED);
        Skill skill = skill(7L, "Java");
        when(projectRepository.findById(3L)).thenReturn(Optional.of(project));
        when(skillRepository.findById(7L)).thenReturn(Optional.of(skill));
        when(requirementRepository.existsByProjectIdAndSkillId(3L, 7L)).thenReturn(false);
        when(requirementRepository.save(any(ProjectRequirement.class))).thenAnswer(invocation -> {
            ProjectRequirement saved = invocation.getArgument(0);
            saved.setId(11L);
            return saved;
        });
        var added = service.addRequirement(3L, new ProjectRequirementRequest(7L, 3, 2));
        assertEquals(7L, added.skillId());
        assertEquals(3, added.minimumProficiency());

        ProjectRequirement existing = requirement(project, skill, 3, 2);
        existing.setId(11L);
        when(requirementRepository.findByIdAndProjectId(11L, 3L)).thenReturn(Optional.of(existing));
        when(requirementRepository.existsByProjectIdAndSkillIdAndIdNot(3L, 7L, 11L)).thenReturn(false);
        var updated = service.updateRequirement(3L, 11L, new ProjectRequirementRequest(7L, 5, 4));
        assertEquals(5, updated.minimumProficiency());
        assertEquals(4, updated.requiredCount());
    }

    @Test
    void rejectsDuplicateRequirementAndUnknownSkillOrProject() {
        when(projectRepository.findById(3L)).thenReturn(Optional.of(project(3L, "P-3", "Apollo", ProjectStatus.PLANNED)));
        when(skillRepository.findById(7L)).thenReturn(Optional.of(skill(7L, "Java")));
        when(requirementRepository.existsByProjectIdAndSkillId(3L, 7L)).thenReturn(true);
        assertThrows(ResourceConflictException.class,
                () -> service.addRequirement(3L, new ProjectRequirementRequest(7L, 3, 1)));

        when(skillRepository.findById(8L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.addRequirement(3L, new ProjectRequirementRequest(8L, 3, 1)));
        when(projectRepository.findById(99L)).thenReturn(Optional.empty());
        assertThrows(ResourceNotFoundException.class,
                () -> service.addRequirement(99L, new ProjectRequirementRequest(7L, 3, 1)));
    }

    @Test
    void removesRequirementScopedToProject() {
        Project project = project(3L, "P-3", "Apollo", ProjectStatus.PLANNED);
        ProjectRequirement requirement = requirement(project, skill(7L, "Java"), 3, 1);
        when(projectRepository.findById(3L)).thenReturn(Optional.of(project));
        when(requirementRepository.findByIdAndProjectId(11L, 3L)).thenReturn(Optional.of(requirement));

        service.removeRequirement(3L, 11L);

        verify(requirementRepository).delete(requirement);
    }

    private Project project(Long id, String code, String name, ProjectStatus status) {
        Project project = new Project();
        project.setId(id);
        project.setCode(code);
        project.setName(name);
        project.setStartDate(LocalDate.of(2026, 1, 1));
        project.setStatus(status);
        return project;
    }

    private Skill skill(Long id, String name) {
        Skill skill = new Skill();
        skill.setId(id);
        skill.setName(name);
        skill.setCategory("Engineering");
        return skill;
    }

    private ProjectRequirement requirement(Project project, Skill skill, int proficiency, int count) {
        ProjectRequirement requirement = new ProjectRequirement();
        requirement.setProject(project);
        requirement.setSkill(skill);
        requirement.setMinimumProficiency(proficiency);
        requirement.setRequiredCount(count);
        return requirement;
    }
}
