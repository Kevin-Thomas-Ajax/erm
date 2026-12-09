package com.example.resourcemanagement.repository;

import com.example.resourcemanagement.entity.Allocation;
import com.example.resourcemanagement.entity.AllocationStatus;
import com.example.resourcemanagement.dto.report.EmployeeAllocationTotal;
import com.example.resourcemanagement.dto.report.ProjectAllocationDistributionResponse;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AllocationRepository extends JpaRepository<Allocation, Long> {
    List<Allocation> findByEmployeeId(Long employeeId);
    List<Allocation> findByEmployeeIdAndStatus(Long employeeId, AllocationStatus status);
    List<Allocation> findByProjectId(Long projectId);
    Page<Allocation> findByProjectId(Long projectId, Pageable pageable);
    Page<Allocation> findByEmployeeId(Long employeeId, Pageable pageable);

    @Query("select a from Allocation a join fetch a.employee join fetch a.project " +
            "where a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate) " +
            "and (:projectId is null or a.project.id = :projectId) order by a.employee.id, a.project.id")
    List<Allocation> findActiveOnDate(@Param("reportDate") LocalDate reportDate,
                                      @Param("projectId") Long projectId);

    @Query("select a from Allocation a join fetch a.project " +
            "where a.employee.id = :employeeId and a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate) order by a.project.id")
    List<Allocation> findActiveForEmployeeOnDate(@Param("employeeId") Long employeeId,
                                                 @Param("reportDate") LocalDate reportDate,
                                                 @Param("projectId") Long projectId);

    @Query("select coalesce(sum(a.allocationPercentage), 0) from Allocation a " +
            "where a.employee.id = :employeeId and a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate) " +
            "and (:projectId is null or a.project.id = :projectId)")
    java.math.BigDecimal sumActiveForEmployeeOnDate(@Param("employeeId") Long employeeId,
                                                    @Param("reportDate") LocalDate reportDate,
                                                    @Param("projectId") Long projectId);

    @Query("select new com.example.resourcemanagement.dto.report.EmployeeAllocationTotal(a.employee.id, sum(a.allocationPercentage)) " +
            "from Allocation a where a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate) " +
            "and (:projectId is null or a.project.id = :projectId) group by a.employee.id")
    List<EmployeeAllocationTotal> sumActiveByEmployeeOnDate(@Param("reportDate") LocalDate reportDate,
                                                            @Param("projectId") Long projectId);

    @Query("select new com.example.resourcemanagement.dto.report.ProjectAllocationDistributionResponse(" +
            "a.project.id, a.project.code, a.project.name, :reportDate, count(distinct a.employee.id), sum(a.allocationPercentage)) " +
            "from Allocation a where a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate) " +
            "group by a.project.id, a.project.code, a.project.name order by a.project.code")
    List<ProjectAllocationDistributionResponse> projectDistributionOnDate(@Param("reportDate") LocalDate reportDate);

    @Query("select coalesce(sum(a.allocationPercentage), 0) from Allocation a " +
            "where a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate)")
    java.math.BigDecimal sumActiveOnDate(@Param("reportDate") LocalDate reportDate);

    @Query("select count(distinct a.employee.id) from Allocation a " +
            "where a.status = com.example.resourcemanagement.entity.AllocationStatus.ACTIVE " +
            "and a.startDate <= :reportDate and (a.endDate is null or a.endDate >= :reportDate)")
    long countDistinctActiveEmployeesOnDate(@Param("reportDate") LocalDate reportDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Allocation a where a.id = :id")
    Optional<Allocation> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            select a from Allocation a
            where a.employee.id = :employeeId
              and a.status = :status
              and (a.endDate is null or a.endDate >= :candidateStart)
              and (:candidateEnd is null or a.startDate <= :candidateEnd)
              and (:excludedId is null or a.id <> :excludedId)
            """)
    List<Allocation> findOverlapping(@Param("employeeId") Long employeeId,
                                     @Param("status") AllocationStatus status,
                                     @Param("candidateStart") LocalDate candidateStart,
                                     @Param("candidateEnd") LocalDate candidateEnd,
                                     @Param("excludedId") Long excludedId);

    @Query("""
            select a from Allocation a
            where a.employee.id = :employeeId
              and a.project.id = :projectId
              and a.status = :status
              and a.startDate <= :workDate
              and (a.endDate is null or a.endDate >= :workDate)
            """)
    List<Allocation> findCovering(@Param("employeeId") Long employeeId,
                                  @Param("projectId") Long projectId,
                                  @Param("status") AllocationStatus status,
                                  @Param("workDate") LocalDate workDate);

    @Query(value = """
            select a from Allocation a
            where (:employeeId is null or a.employee.id = :employeeId)
              and (:projectId is null or a.project.id = :projectId)
              and (:status is null or a.status = :status)
              and (:fromDate is null or a.endDate is null or a.endDate >= :fromDate)
              and (:toDate is null or a.startDate <= :toDate)
            """,
            countQuery = """
            select count(a) from Allocation a
            where (:employeeId is null or a.employee.id = :employeeId)
              and (:projectId is null or a.project.id = :projectId)
              and (:status is null or a.status = :status)
              and (:fromDate is null or a.endDate is null or a.endDate >= :fromDate)
              and (:toDate is null or a.startDate <= :toDate)
            """)
    Page<Allocation> findFiltered(@Param("employeeId") Long employeeId,
                                  @Param("projectId") Long projectId,
                                  @Param("status") AllocationStatus status,
                                  @Param("fromDate") LocalDate fromDate,
                                  @Param("toDate") LocalDate toDate,
                                  Pageable pageable);
}
