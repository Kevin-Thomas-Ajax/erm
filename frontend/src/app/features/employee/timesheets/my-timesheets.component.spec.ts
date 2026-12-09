import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MyTimesheetsComponent } from './my-timesheets.component';

describe('MyTimesheetsComponent', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MyTimesheetsComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function mount(): HTMLElement {
    const fixture = TestBed.createComponent(MyTimesheetsComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    http.expectOne('http://localhost:8080/api/employee/timesheets?page=0&size=20').flush({ content: [], number: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true });
    const week = fixture.componentInstance.weekBounds();
    http.expectOne(request => request.url === 'http://localhost:8080/api/employee/timesheets/summary' && request.params.get('fromDate') === week.from && request.params.get('toDate') === week.to)
      .flush({ fromDate: week.from, toDate: week.to, totalHours: 0, dailyTotals: [], weeklyTotals: [] });
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows an empty state and automatic approval messaging without approval controls', () => {
    const page = mount();
    expect(page.textContent).toContain('No time entries found');
    expect(page.textContent).toContain('automatically approved');
    expect(Array.from(page.querySelectorAll('button')).map(button => button.textContent).join(' ')).not.toMatch(/approve|reject/i);
  });

  it('shows a clear API error for a failed own-timesheet request', () => {
    const fixture = TestBed.createComponent(MyTimesheetsComponent);
    fixture.detectChanges();
    http.expectOne('http://localhost:8080/api/employee/tasks?page=0&size=100').flush({ content: [], number: 0, size: 100, totalElements: 0, totalPages: 0, first: true, last: true });
    http.expectOne('http://localhost:8080/api/employee/timesheets?page=0&size=20').flush({ message: 'Timesheets unavailable' }, { status: 503, statusText: 'Unavailable' });
    const week = fixture.componentInstance.weekBounds();
    http.expectOne(request => request.url === 'http://localhost:8080/api/employee/timesheets/summary' && request.params.get('fromDate') === week.from && request.params.get('toDate') === week.to)
      .flush({ fromDate: week.from, toDate: week.to, totalHours: 0, dailyTotals: [], weeklyTotals: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Timesheets unavailable');
  });
});
