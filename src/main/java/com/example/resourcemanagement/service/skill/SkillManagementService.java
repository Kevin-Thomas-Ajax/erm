package com.example.resourcemanagement.service.skill;

import com.example.resourcemanagement.dto.skill.EmployeeSkillEntryRequest;
import com.example.resourcemanagement.dto.skill.EmployeeSkillResponse;
import com.example.resourcemanagement.dto.skill.SkillCreateRequest;
import com.example.resourcemanagement.dto.skill.SkillResponse;
import com.example.resourcemanagement.dto.skill.SkillUpdateRequest;
import com.example.resourcemanagement.dto.skill.UpdateEmployeeSkillsRequest;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.EmployeeSkill;
import com.example.resourcemanagement.entity.Skill;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.exception.ResourceNotFoundException;
import com.example.resourcemanagement.mapper.SkillMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.EmployeeSkillRepository;
import com.example.resourcemanagement.repository.SkillRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class SkillManagementService {
    private final SkillRepository skillRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeSkillRepository employeeSkillRepository;
    private final SkillMapper skillMapper;

    public SkillManagementService(SkillRepository skillRepository,
                                  EmployeeRepository employeeRepository,
                                  EmployeeSkillRepository employeeSkillRepository,
                                  SkillMapper skillMapper) {
        this.skillRepository = skillRepository;
        this.employeeRepository = employeeRepository;
        this.employeeSkillRepository = employeeSkillRepository;
        this.skillMapper = skillMapper;
    }

    @Transactional
    public SkillResponse create(SkillCreateRequest request) {
        String name = request.name().trim();
        if (skillRepository.existsByNameIgnoreCase(name)) {
            throw new ResourceConflictException("Skill name is already in use");
        }
        Skill skill = new Skill();
        skill.setName(name);
        skill.setCategory(normalizeOptional(request.category()));
        skill.setActive(true);
        return skillMapper.toResponse(skillRepository.save(skill));
    }

    @Transactional(readOnly = true)
    public List<SkillResponse> listAll() {
        return skillRepository.findAll(Sort.by(Sort.Direction.ASC, "name")).stream()
                .map(skillMapper::toResponse).toList();
    }

    @Transactional
    public SkillResponse update(Long id, SkillUpdateRequest request) {
        Skill skill = findSkill(id);
        String name = request.name().trim();
        if (skillRepository.existsByNameIgnoreCaseAndIdNot(name, id)) {
            throw new ResourceConflictException("Skill name is already in use");
        }
        skill.setName(name);
        skill.setCategory(normalizeOptional(request.category()));
        skill.setActive(request.active());
        return skillMapper.toResponse(skillRepository.save(skill));
    }

    @Transactional(readOnly = true)
    public List<EmployeeSkillResponse> ownSkills(Long userId) {
        Employee employee = findEmployeeByUserId(userId);
        return employeeSkillRepository.findByEmployeeIdOrderBySkillNameAsc(employee.getId()).stream()
                .map(skillMapper::toEmployeeSkillResponse).toList();
    }

    @Transactional
    public List<EmployeeSkillResponse> updateOwnSkills(Long userId, UpdateEmployeeSkillsRequest request) {
        validateUniqueSkillIds(request);
        return updateEmployeeSkills(findEmployeeByUserId(userId), request);
    }

    @Transactional(readOnly = true)
    public List<EmployeeSkillResponse> skillsForEmployee(Long employeeId) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + employeeId + " was not found"));
        return employeeSkillRepository.findByEmployeeIdOrderBySkillNameAsc(employee.getId()).stream()
                .map(skillMapper::toEmployeeSkillResponse).toList();
    }

    @Transactional
    public List<EmployeeSkillResponse> updateEmployeeSkills(Long employeeId, UpdateEmployeeSkillsRequest request) {
        validateUniqueSkillIds(request);
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee " + employeeId + " was not found"));
        return updateEmployeeSkills(employee, request);
    }

    private List<EmployeeSkillResponse> updateEmployeeSkills(Employee employee, UpdateEmployeeSkillsRequest request) {
        for (EmployeeSkillEntryRequest entry : request.skills()) {
            Skill skill = findSkill(entry.skillId());
            EmployeeSkill employeeSkill = employeeSkillRepository
                    .findByEmployeeIdAndSkillId(employee.getId(), skill.getId()).orElse(null);
            if (employeeSkill == null) {
                if (!skill.isActive()) {
                    throw new ResourceConflictException("Inactive skills cannot be added to an employee profile");
                }
                employeeSkill = new EmployeeSkill();
                employeeSkill.setEmployee(employee);
                employeeSkill.setSkill(skill);
            }
            employeeSkill.setProficiencyLevel(entry.proficiencyLevel());
            employeeSkillRepository.save(employeeSkill);
        }
        return employeeSkillRepository.findByEmployeeIdOrderBySkillNameAsc(employee.getId()).stream()
                .map(skillMapper::toEmployeeSkillResponse).toList();
    }

    private void validateUniqueSkillIds(UpdateEmployeeSkillsRequest request) {
        Set<Long> requestedIds = new HashSet<>();
        for (EmployeeSkillEntryRequest entry : request.skills()) {
            if (!requestedIds.add(entry.skillId())) {
                throw new IllegalArgumentException("A skill may appear only once in a request");
            }
        }
    }

    private Skill findSkill(Long id) {
        return skillRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Skill " + id + " was not found"));
    }

    private Employee findEmployeeByUserId(Long userId) {
        return employeeRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Employee profile was not found"));
    }

    private String normalizeOptional(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
