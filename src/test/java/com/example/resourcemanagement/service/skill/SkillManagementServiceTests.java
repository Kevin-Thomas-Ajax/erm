package com.example.resourcemanagement.service.skill;

import com.example.resourcemanagement.dto.skill.EmployeeSkillEntryRequest;
import com.example.resourcemanagement.dto.skill.UpdateEmployeeSkillsRequest;
import com.example.resourcemanagement.entity.Employee;
import com.example.resourcemanagement.entity.EmployeeSkill;
import com.example.resourcemanagement.entity.Skill;
import com.example.resourcemanagement.exception.ResourceConflictException;
import com.example.resourcemanagement.mapper.SkillMapper;
import com.example.resourcemanagement.repository.EmployeeRepository;
import com.example.resourcemanagement.repository.EmployeeSkillRepository;
import com.example.resourcemanagement.repository.SkillRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SkillManagementServiceTests {
    @Mock SkillRepository skillRepository;
    @Mock EmployeeRepository employeeRepository;
    @Mock EmployeeSkillRepository employeeSkillRepository;

    private SkillManagementService service;

    @BeforeEach
    void setUp() {
        service = new SkillManagementService(skillRepository, employeeRepository, employeeSkillRepository,
                new SkillMapper());
    }

    @Test
    void managerCanCreateAndListCatalogueSkills() {
        when(skillRepository.existsByNameIgnoreCase("java")).thenReturn(false);
        when(skillRepository.save(any(Skill.class))).thenAnswer(invocation -> {
            Skill skill = invocation.getArgument(0);
            skill.setId(4L);
            return skill;
        });
        Skill listed = skill(4L, "java", true);
        when(skillRepository.findAll(org.springframework.data.domain.Sort.by(
                org.springframework.data.domain.Sort.Direction.ASC, "name"))).thenReturn(List.of(listed));

        var created = service.create(new com.example.resourcemanagement.dto.skill.SkillCreateRequest(" java ", "Platform"));
        var results = service.listAll();

        assertEquals(4L, created.id());
        assertEquals("java", created.name());
        assertEquals("Platform", created.category());
        assertEquals(1, results.size());
        assertEquals("java", results.getFirst().name());
    }

    @Test
    void duplicateSkillNameIsRejectedCaseInsensitively() {
        when(skillRepository.existsByNameIgnoreCase("Java")).thenReturn(true);
        assertThrows(ResourceConflictException.class,
                () -> service.create(new com.example.resourcemanagement.dto.skill.SkillCreateRequest("Java", null)));
        verify(skillRepository, never()).save(any());
    }

    @Test
    void managerCanRenameSkillAndDeactivateIt() {
        Skill skill = skill(6L, "Old", true);
        when(skillRepository.findById(6L)).thenReturn(Optional.of(skill));
        when(skillRepository.existsByNameIgnoreCaseAndIdNot("new", 6L)).thenReturn(false);
        when(skillRepository.save(skill)).thenReturn(skill);

        var response = service.update(6L,
                new com.example.resourcemanagement.dto.skill.SkillUpdateRequest(" new ", null, false));

        assertEquals("new", response.name());
        assertNull(response.category());
        assertFalse(response.active());
    }

    @Test
    void employeeSkillPutAddsNewAndUpdatesExistingAssociations() {
        Employee employee = new Employee();
        employee.setId(17L);
        when(employeeRepository.findByUserId(7L)).thenReturn(Optional.of(employee));
        Skill existingSkill = skill(1L, "Java", true);
        Skill newSkill = skill(2L, "Spring", true);
        when(skillRepository.findById(1L)).thenReturn(Optional.of(existingSkill));
        when(skillRepository.findById(2L)).thenReturn(Optional.of(newSkill));
        EmployeeSkill existing = new EmployeeSkill();
        existing.setEmployee(employee);
        existing.setSkill(existingSkill);
        existing.setProficiencyLevel(2);
        when(employeeSkillRepository.findByEmployeeIdAndSkillId(17L, 1L)).thenReturn(Optional.of(existing));
        when(employeeSkillRepository.findByEmployeeIdAndSkillId(17L, 2L)).thenReturn(Optional.empty());
        when(employeeSkillRepository.save(any(EmployeeSkill.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(employeeSkillRepository.findByEmployeeIdOrderBySkillNameAsc(17L)).thenAnswer(invocation -> {
            EmployeeSkill added = new EmployeeSkill();
            added.setEmployee(employee);
            added.setSkill(newSkill);
            added.setProficiencyLevel(4);
            return List.of(existing, added);
        });

        var response = service.updateOwnSkills(7L, new UpdateEmployeeSkillsRequest(List.of(
                new EmployeeSkillEntryRequest(1L, 5), new EmployeeSkillEntryRequest(2L, 4))));

        assertEquals(5, existing.getProficiencyLevel());
        assertEquals(2, response.size());
        assertEquals(5, response.getFirst().proficiencyLevel());
        assertEquals(4, response.get(1).proficiencyLevel());
        verify(employeeSkillRepository, times(2)).save(any(EmployeeSkill.class));
    }

    @Test
    void repeatedSkillIdsInRequestAreRejected() {
        var request = new UpdateEmployeeSkillsRequest(List.of(
                new EmployeeSkillEntryRequest(1L, 2), new EmployeeSkillEntryRequest(1L, 4)));

        assertThrows(IllegalArgumentException.class, () -> service.updateOwnSkills(7L, request));
        verifyNoInteractions(skillRepository, employeeRepository, employeeSkillRepository);
    }

    @Test
    void inactiveSkillCannotBeAddedToEmployee() {
        Employee employee = new Employee();
        employee.setId(17L);
        Skill inactive = skill(1L, "Legacy", false);
        when(employeeRepository.findByUserId(7L)).thenReturn(Optional.of(employee));
        when(skillRepository.findById(1L)).thenReturn(Optional.of(inactive));
        when(employeeSkillRepository.findByEmployeeIdAndSkillId(17L, 1L)).thenReturn(Optional.empty());

        assertThrows(ResourceConflictException.class, () -> service.updateOwnSkills(7L,
                new UpdateEmployeeSkillsRequest(List.of(new EmployeeSkillEntryRequest(1L, 3)))));
        verify(employeeSkillRepository, never()).save(any());
    }

    @Test
    void managerCanReadEmployeeSkillsAndUpdateExistingInactiveSkillProficiency() {
        Employee employee = new Employee();
        employee.setId(17L);
        Skill inactive = skill(8L, "Legacy", false);
        EmployeeSkill association = new EmployeeSkill();
        association.setEmployee(employee);
        association.setSkill(inactive);
        association.setProficiencyLevel(2);
        when(employeeRepository.findById(17L)).thenReturn(Optional.of(employee));
        when(employeeSkillRepository.findByEmployeeIdOrderBySkillNameAsc(17L)).thenReturn(List.of(association));
        when(skillRepository.findById(8L)).thenReturn(Optional.of(inactive));
        when(employeeSkillRepository.findByEmployeeIdAndSkillId(17L, 8L)).thenReturn(Optional.of(association));
        when(employeeSkillRepository.save(association)).thenReturn(association);

        var before = service.skillsForEmployee(17L);
        var after = service.updateEmployeeSkills(17L, new UpdateEmployeeSkillsRequest(List.of(
                new EmployeeSkillEntryRequest(8L, 5))));

        assertEquals(2, before.getFirst().proficiencyLevel());
        assertEquals(5, after.getFirst().proficiencyLevel());
        verify(employeeSkillRepository).save(association);
    }

    private Skill skill(Long id, String name, boolean active) {
        Skill skill = new Skill();
        skill.setId(id);
        skill.setName(name);
        skill.setActive(active);
        return skill;
    }
}
