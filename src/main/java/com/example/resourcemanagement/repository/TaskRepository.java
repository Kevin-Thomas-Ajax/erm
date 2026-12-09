package com.example.resourcemanagement.repository;

import com.example.resourcemanagement.entity.Task;
import com.example.resourcemanagement.entity.TaskStatus;
import com.example.resourcemanagement.dto.report.TaskStatusAggregate;
import com.example.resourcemanagement.dto.report.ProjectTaskStatusAggregate;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long> {
    Page<Task> findByProjectId(Long projectId, Pageable pageable);
    long countByProjectId(Long projectId);
    List<Task> findByAssigneeId(Long employeeId);
    boolean existsByIdAndAssigneeId(Long taskId, Long employeeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Task t where t.id = :id")
    Optional<Task> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Task t where t.id = :id and t.assignee.id = :employeeId")
    Optional<Task> findByIdAndAssigneeIdForUpdate(@Param("id") Long id,
                                                   @Param("employeeId") Long employeeId);

    @Query(value = """
            select t from Task t left join t.assignee a
            where (:projectId is null or t.project.id = :projectId)
              and (:assigneeId is null or a.id = :assigneeId)
              and (:status is null or t.status = :status)
              and (:title is null or lower(t.title) like lower(concat('%', :title, '%')))
              and (:dueFrom is null or t.dueDate >= :dueFrom)
              and (:dueTo is null or t.dueDate <= :dueTo)
            """,
            countQuery = """
            select count(t) from Task t left join t.assignee a
            where (:projectId is null or t.project.id = :projectId)
              and (:assigneeId is null or a.id = :assigneeId)
              and (:status is null or t.status = :status)
              and (:title is null or lower(t.title) like lower(concat('%', :title, '%')))
              and (:dueFrom is null or t.dueDate >= :dueFrom)
              and (:dueTo is null or t.dueDate <= :dueTo)
            """)
    Page<Task> findFiltered(@Param("projectId") Long projectId,
                             @Param("assigneeId") Long assigneeId,
                             @Param("status") TaskStatus status,
                             @Param("title") String title,
                             @Param("dueFrom") LocalDate dueFrom,
                             @Param("dueTo") LocalDate dueTo,
                             Pageable pageable);

    Optional<Task> findByIdAndAssigneeId(Long id, Long assigneeId);

    @Query("select new com.example.resourcemanagement.dto.report.TaskStatusAggregate(t.status, count(t)) " +
            "from Task t where (:projectId is null or t.project.id = :projectId) group by t.status")
    List<TaskStatusAggregate> countByStatusForProject(@Param("projectId") Long projectId);

    @Query("select new com.example.resourcemanagement.dto.report.ProjectTaskStatusAggregate(t.project.id, t.project.code, t.project.name, t.status, count(t)) " +
            "from Task t group by t.project.id, t.project.code, t.project.name, t.status order by t.project.code, t.status")
    List<ProjectTaskStatusAggregate> countByStatusGroupedByProject();

    long countByAssigneeId(Long employeeId);

    long countByAssigneeIdAndStatus(Long employeeId, TaskStatus status);

    @Query("select count(distinct t.assignee.id) from Task t where t.project.id = :projectId and t.assignee is not null")
    long countDistinctAssigneesByProject(@Param("projectId") Long projectId);

    @Query(value = """
            select t from Task t
            where (:projectId is null or t.project.id = :projectId)
              and (:status is null or t.status = :status)
              and (:hasActivity is null
                   or (:hasActivity = true and exists (
                       select ts.id from Timesheet ts where ts.task = t
                         and ts.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED
                         and ts.workDate >= :fromDate and ts.workDate <= :toDate))
                   or (:hasActivity = false and not exists (
                       select ts.id from Timesheet ts where ts.task = t
                         and ts.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED
                         and ts.workDate >= :fromDate and ts.workDate <= :toDate)))
            """,
            countQuery = """
            select count(t) from Task t
            where (:projectId is null or t.project.id = :projectId)
              and (:status is null or t.status = :status)
              and (:hasActivity is null
                   or (:hasActivity = true and exists (
                       select ts.id from Timesheet ts where ts.task = t
                         and ts.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED
                         and ts.workDate >= :fromDate and ts.workDate <= :toDate))
                   or (:hasActivity = false and not exists (
                       select ts.id from Timesheet ts where ts.task = t
                         and ts.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED
                         and ts.workDate >= :fromDate and ts.workDate <= :toDate)))
            """)
    Page<Task> findReportTasks(@Param("projectId") Long projectId,
                               @Param("status") TaskStatus status,
                               @Param("fromDate") LocalDate fromDate,
                               @Param("toDate") LocalDate toDate,
                               @Param("hasActivity") Boolean hasActivity,
                               Pageable pageable);
}
