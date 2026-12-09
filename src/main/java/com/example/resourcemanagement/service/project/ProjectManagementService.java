package com.example.resourcemanagement.service.project;

import com.example.resourcemanagement.dto.common.PageResponse;
import com.example.resourcemanagement.dto.project.ProjectCreateRequest;
import com.example.resourcemanagement.dto.project.ProjectRequirementRequest;
import com.example.resourcemanagement.dto.project.ProjectRequirementResponse;
import com.example.resourcemanagement.dto.project.ProjectResponse;
import com.example.resourcemanagement.dto.project.ProjectSummaryResponse;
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
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.List;

@Service
public class ProjectManagementService {
    private final ProjectRepository projectRepository;
    private final ProjectRequirementRepository requirementRepository;
    private final SkillRepository skillRepository;
    private final ProjectMapper projectMapper;

    public ProjectManagementService(ProjectRepository projectRepository,
                                    ProjectRequirementRepository requirementRepository,
                                    SkillRepository skillRepository,
                                    ProjectMapper projectMapper) {
        this.projectRepository = projectRepository;
        this.requirementRepository = requirementRepository;
        this.skillRepository = skillRepository;
        this.projectMapper = projectMapper;
    }

    @Transactional
    public ProjectResponse create(ProjectCreateRequest request) {
        validateDateRange(request.startDate(), request.endDate());
        String code = request.code().trim();
        if (projectRepository.existsByCodeIgnoreCase(code)) {
            throw new ResourceConflictException("Project code is already in use");
        }
        Project project = new Project();
        project.setCode(code);
        project.setName(request.name().trim());
        project.setDescription(request.description());
        project.setStartDate(request.startDate());
        project.setEndDate(request.endDate());
        project.setStatus(ProjectStatus.PLANNED);
        Project saved = projectRepository.save(project);
        return projectMapper.toResponse(saved, List.of());
    }

    @Transactional(readOnly = true)
    public PageResponse<ProjectSummaryResponse> list(String name, ProjectStatus status, Pageable pageable) {
        String search = name == null || name.isBlank() ? null : name.trim();
        Page<Project> page;
        if (search != null && status != null) {
            page = projectRepository.findByNameContainingIgnoreCaseAndStatus(search, status, pageable);
        } else if (search != null) {
            page = projectRepository.findByNameContainingIgnoreCase(search, pageable);
        } else if (status != null) {
            page = projectRepository.findByStatus(status, pageable);
        } else {
            page = projectRepository.findAll(pageable);
        }
        return PageResponse.from(page.map(projectMapper::toSummary));
    }

    @Transactional(readOnly = true)
    public ProjectResponse getById(Long id) {
        Project project = findProject(id);
        return projectMapper.toResponse(project, requirementRepository.findByProjectIdOrderBySkillNameAsc(id));
    }

    @Transactional
    public ProjectResponse update(Long id, ProjectUpdateRequest request) {
        validateDateRange(request.startDate(), request.endDate());
        Project project = findProject(id);
        String code = request.code().trim();
        if (projectRepository.existsByCodeIgnoreCaseAndIdNot(code, id)) {
            throw new ResourceConflictException("Project code is already in use");
        }
        validateTransition(project.getStatus(), request.status());
        project.setCode(code);
        project.setName(request.name().trim());
        project.setDescription(request.description());
        project.setStartDate(request.startDate());
        project.setEndDate(request.endDate());
        project.setStatus(request.status());
        Project saved = projectRepository.save(project);
        return projectMapper.toResponse(saved, requirementRepository.findByProjectIdOrderBySkillNameAsc(id));
    }

    @Transactional
    public ProjectRequirementResponse addRequirement(Long projectId, ProjectRequirementRequest request) {
        Project project = findProject(projectId);
        Skill skill = findSkill(request.skillId());
        if (requirementRepository.existsByProjectIdAndSkillId(projectId, skill.getId())) {
            throw new ResourceConflictException("This skill is already required by the project");
        }
        ProjectRequirement requirement = new ProjectRequirement();
        requirement.setProject(project);
        requirement.setSkill(skill);
        requirement.setMinimumProficiency(request.minimumProficiency());
        requirement.setRequiredCount(request.requiredCount());
        return projectMapper.toRequirementResponse(requirementRepository.save(requirement));
    }

    @Transactional(readOnly = true)
    public List<ProjectRequirementResponse> getRequirements(Long projectId) {
        findProject(projectId);
        return requirementRepository.findByProjectIdOrderBySkillNameAsc(projectId).stream()
                .map(projectMapper::toRequirementResponse).toList();
    }

    @Transactional
    public ProjectRequirementResponse updateRequirement(Long projectId, Long requirementId,
                                                          ProjectRequirementRequest request) {
        findProject(projectId);
        ProjectRequirement requirement = requirementRepository.findByIdAndProjectId(requirementId, projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project requirement " + requirementId + " was not found"));
        Skill skill = findSkill(request.skillId());
        if (requirementRepository.existsByProjectIdAndSkillIdAndIdNot(projectId, skill.getId(), requirementId)) {
            throw new ResourceConflictException("This skill is already required by the project");
        }
        requirement.setSkill(skill);
        requirement.setMinimumProficiency(request.minimumProficiency());
        requirement.setRequiredCount(request.requiredCount());
        return projectMapper.toRequirementResponse(requirementRepository.save(requirement));
    }

    @Transactional
    public void removeRequirement(Long projectId, Long requirementId) {
        findProject(projectId);
        ProjectRequirement requirement = requirementRepository.findByIdAndProjectId(requirementId, projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Project requirement " + requirementId + " was not found"));
        requirementRepository.delete(requirement);
    }

    private Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Project " + id + " was not found"));
    }

    private Skill findSkill(Long id) {
        return skillRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Skill " + id + " was not found"));
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("endDate must be on or after startDate");
        }
    }

    private void validateTransition(ProjectStatus current, ProjectStatus next) {
        if (current == next) return;
        boolean allowed = switch (current) {
            case PLANNED -> next == ProjectStatus.ACTIVE || next == ProjectStatus.ON_HOLD || next == ProjectStatus.CANCELLED;
            case ACTIVE -> next == ProjectStatus.ON_HOLD || next == ProjectStatus.COMPLETED || next == ProjectStatus.CANCELLED;
            case ON_HOLD -> next == ProjectStatus.ACTIVE || next == ProjectStatus.CANCELLED;
            case COMPLETED, CANCELLED -> false;
        };
        if (!allowed) throw new ResourceConflictException("Project status cannot transition from " + current + " to " + next);
    }
}
