import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WeekTimesheets } from './week-timesheets';

describe('WeekTimesheets', () => {
  let component: WeekTimesheets;
  let fixture: ComponentFixture<WeekTimesheets>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WeekTimesheets]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WeekTimesheets);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
