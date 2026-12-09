import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ProjectDirectoryComponent } from './project-directory.component';

describe('ProjectDirectoryComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ProjectDirectoryComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('loads backend pagination and applies name and status filters', () => {
    const fixture = TestBed.createComponent(ProjectDirectoryComponent);
    fixture.detectChanges();
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/projects' && request.params.get('page') === '0' && request.params.get('size') === '20')
      .flush({ content: [{ id: 4, code: 'PRJ-4', name: 'Platform Refresh', startDate: '2026-01-01', endDate: null, status: 'PLANNED' }], number: 0, size: 20, totalElements: 21, totalPages: 2, first: true, last: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Platform Refresh');
    expect(fixture.componentInstance.totalElements()).toBe(21);
    fixture.componentInstance.nameControl.setValue(' platform ');
    fixture.componentInstance.statusControl.setValue('ACTIVE');
    fixture.componentInstance.applyFilters();
    http.expectOne(request => request.url === 'http://localhost:8080/api/manager/projects'
      && request.params.get('name') === 'platform' && request.params.get('status') === 'ACTIVE' && request.params.get('page') === '0')
      .flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matching projects');
  });

  it('shows a recoverable API error state', () => {
    const fixture = TestBed.createComponent(ProjectDirectoryComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/manager/projects?page=0&size=20')
      .flush({ message: 'Project service unavailable' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance.errorMessage()).toContain('Project service unavailable');
    expect(fixture.nativeElement.textContent).toContain('Retry');
  });
});
