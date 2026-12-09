package com.example.resourcemanagement.repository;

import com.example.resourcemanagement.entity.Timesheet;
import com.example.resourcemanagement.dto.report.MonthlyHoursResponse;
import com.example.resourcemanagement.dto.report.ProjectHoursResponse;
import com.example.resourcemanagement.dto.report.TaskHoursAggregate;
import com.example.resourcemanagement.dto.timesheet.DailyHoursResponse;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Collection;

public interface TimesheetRepository extends JpaRepository<Timesheet, Long> {
    Optional<Timesheet> findByEmployeeIdAndTaskIdAndWorkDate(Long employeeId, Long taskId, LocalDate workDate);

    Optional<Timesheet> findByIdAndEmployeeId(Long id, Long employeeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Timesheet t where t.id = :id and t.employee.id = :employeeId")
    Optional<Timesheet> findByIdAndEmployeeIdForUpdate(@Param("id") Long id,
                                                       @Param("employeeId") Long employeeId);

    @Query("select coalesce(sum(t.workingHours), 0) from Timesheet t where t.employee.id = :employeeId and t.workDate = :workDate")
    BigDecimal sumHoursForEmployeeOnDate(@Param("employeeId") Long employeeId,
                                         @Param("workDate") LocalDate workDate);

    @Query(value = """
            select t from Timesheet t
            where (:employeeId is null or t.employee.id = :employeeId)
              and (:projectId is null or t.task.project.id = :projectId)
              and (:taskId is null or t.task.id = :taskId)
              and (:fromDate is null or t.workDate >= :fromDate)
              and (:toDate is null or t.workDate <= :toDate)
            """,
            countQuery = """
            select count(t) from Timesheet t
            where (:employeeId is null or t.employee.id = :employeeId)
              and (:projectId is null or t.task.project.id = :projectId)
              and (:taskId is null or t.task.id = :taskId)
              and (:fromDate is null or t.workDate >= :fromDate)
              and (:toDate is null or t.workDate <= :toDate)
            """)
    Page<Timesheet> findFiltered(@Param("employeeId") Long employeeId,
                                 @Param("projectId") Long projectId,
                                 @Param("taskId") Long taskId,
                                 @Param("fromDate") LocalDate fromDate,
                                 @Param("toDate") LocalDate toDate,
                                 Pageable pageable);

    List<Timesheet> findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(Long employeeId,
                                                                          LocalDate fromDate,
                                                                          LocalDate toDate);

    @Query("select coalesce(sum(t.workingHours), 0) from Timesheet t where t.task.project.id = :projectId and (:fromDate is null or t.workDate >= :fromDate) and (:toDate is null or t.workDate <= :toDate)")
    BigDecimal sumHoursForProject(@Param("projectId") Long projectId,
                                  @Param("fromDate") LocalDate fromDate,
                                  @Param("toDate") LocalDate toDate);

    @Query("select count(t) from Timesheet t where t.task.project.id = :projectId and (:fromDate is null or t.workDate >= :fromDate) and (:toDate is null or t.workDate <= :toDate)")
    long countForProject(@Param("projectId") Long projectId,
                         @Param("fromDate") LocalDate fromDate,
                         @Param("toDate") LocalDate toDate);

    @Query("select coalesce(sum(t.workingHours), 0) from Timesheet t where t.task.id = :taskId and (:fromDate is null or t.workDate >= :fromDate) and (:toDate is null or t.workDate <= :toDate)")
    BigDecimal sumHoursForTask(@Param("taskId") Long taskId,
                               @Param("fromDate") LocalDate fromDate,
                               @Param("toDate") LocalDate toDate);

    @Query("select count(t) from Timesheet t where t.task.id = :taskId and (:fromDate is null or t.workDate >= :fromDate) and (:toDate is null or t.workDate <= :toDate)")
    long countForTask(@Param("taskId") Long taskId,
                      @Param("fromDate") LocalDate fromDate,
                      @Param("toDate") LocalDate toDate);

    @Query("select coalesce(sum(t.workingHours), 0) from Timesheet t where t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED and t.workDate >= :fromDate and t.workDate <= :toDate")
    BigDecimal sumApprovedHoursBetween(@Param("fromDate") LocalDate fromDate,
                                       @Param("toDate") LocalDate toDate);

    @Query("select coalesce(sum(t.workingHours), 0) from Timesheet t where t.employee.id = :employeeId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED and t.workDate >= :fromDate and t.workDate <= :toDate")
    BigDecimal sumApprovedHoursForEmployee(@Param("employeeId") Long employeeId,
                                           @Param("fromDate") LocalDate fromDate,
                                           @Param("toDate") LocalDate toDate);

    @Query("select new com.example.resourcemanagement.dto.timesheet.DailyHoursResponse(t.workDate, sum(t.workingHours)) " +
            "from Timesheet t where t.employee.id = :employeeId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED " +
            "and t.workDate >= :fromDate and t.workDate <= :toDate group by t.workDate order by t.workDate")
    List<DailyHoursResponse> approvedDailyHoursForEmployee(@Param("employeeId") Long employeeId,
                                                           @Param("fromDate") LocalDate fromDate,
                                                           @Param("toDate") LocalDate toDate);

    @Query("select new com.example.resourcemanagement.dto.report.MonthlyHoursResponse(year(t.workDate), month(t.workDate), sum(t.workingHours)) " +
            "from Timesheet t where t.employee.id = :employeeId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED " +
            "and t.workDate >= :fromDate and t.workDate <= :toDate group by year(t.workDate), month(t.workDate) order by year(t.workDate), month(t.workDate)")
    List<MonthlyHoursResponse> approvedMonthlyHoursForEmployee(@Param("employeeId") Long employeeId,
                                                               @Param("fromDate") LocalDate fromDate,
                                                               @Param("toDate") LocalDate toDate);

    @Query("select new com.example.resourcemanagement.dto.report.ProjectHoursResponse(t.task.project.id, t.task.project.code, t.task.project.name, sum(t.workingHours)) " +
            "from Timesheet t where t.employee.id = :employeeId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED " +
            "and t.workDate >= :fromDate and t.workDate <= :toDate group by t.task.project.id, t.task.project.code, t.task.project.name order by t.task.project.code")
    List<ProjectHoursResponse> approvedProjectHoursForEmployee(@Param("employeeId") Long employeeId,
                                                               @Param("fromDate") LocalDate fromDate,
                                                               @Param("toDate") LocalDate toDate);

    @Query("select new com.example.resourcemanagement.dto.report.ProjectHoursResponse(t.task.project.id, t.task.project.code, t.task.project.name, sum(t.workingHours)) " +
            "from Timesheet t where t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED " +
            "and t.workDate >= :fromDate and t.workDate <= :toDate group by t.task.project.id, t.task.project.code, t.task.project.name order by t.task.project.code")
    List<ProjectHoursResponse> approvedProjectHours(@Param("fromDate") LocalDate fromDate,
                                                   @Param("toDate") LocalDate toDate);

    @Query("select count(t) from Timesheet t where t.task.project.id = :projectId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED and t.workDate >= :fromDate and t.workDate <= :toDate")
    long countApprovedForProject(@Param("projectId") Long projectId,
                                 @Param("fromDate") LocalDate fromDate,
                                 @Param("toDate") LocalDate toDate);

    @Query("select count(distinct t.employee.id) from Timesheet t where t.task.project.id = :projectId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED and t.workDate >= :fromDate and t.workDate <= :toDate")
    long countApprovedContributorsForProject(@Param("projectId") Long projectId,
                                             @Param("fromDate") LocalDate fromDate,
                                             @Param("toDate") LocalDate toDate);

    @Query("select count(distinct t.task.id) from Timesheet t where t.task.project.id = :projectId and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED and t.workDate >= :fromDate and t.workDate <= :toDate")
    long countTasksWithApprovedActivityForProject(@Param("projectId") Long projectId,
                                                  @Param("fromDate") LocalDate fromDate,
                                                  @Param("toDate") LocalDate toDate);

    @Query("select new com.example.resourcemanagement.dto.report.TaskHoursAggregate(t.task.id, sum(t.workingHours)) " +
            "from Timesheet t where t.task.id in :taskIds and t.status = com.example.resourcemanagement.entity.TimesheetStatus.APPROVED " +
            "and t.workDate >= :fromDate and t.workDate <= :toDate group by t.task.id")
    List<TaskHoursAggregate> approvedHoursByTask(@Param("taskIds") Collection<Long> taskIds,
                                                 @Param("fromDate") LocalDate fromDate,
                                                 @Param("toDate") LocalDate toDate);
}
