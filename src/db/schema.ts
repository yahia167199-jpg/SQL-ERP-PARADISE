import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// 1. App Users
export const appUsers = sqliteTable('app_users', {
  id: text('id').primaryKey(), // Firebase UID or email
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').notNull(), // HR, Finance, Admin, Viewer
  password: text('password'), // Add password field
  status: text('status').notNull().default('Active'),
  permissions: text('permissions', { mode: 'json' }), // Automatically parse/stringify
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// 2. Administrative Departments
export const adminDepartments = sqliteTable('admin_departments', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  managerId: text('manager_id'),
  parentDeptId: text('parent_dept_id'),
});

// 3. Attendance Shifts
export const attendanceShifts = sqliteTable('attendance_shifts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  graceMinutes: integer('grace_minutes').default(0),
  workDays: text('work_days', { mode: 'json' }), // JSON string
});

// 4. Employees
export const employees = sqliteTable('employees', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().unique(), // الرقم الوظيفي
  name: text('name').notNull(),
  iqamaNumber: text('iqama_number'),
  nationality: text('nationality'),
  jobTitle: text('job_title'),
  joinDate: text('join_date'),
  workType: text('work_type'), // Full time, Part time
  bankAccount: text('bank_account'),
  bankCode: text('bank_code'),
  paymentMethod: text('payment_method'), // Bank, Cash
  basicSalary: real('basic_salary').default(0),
  housingAllowance: real('housing_allowance').default(0),
  transportAllowance: real('transport_allowance').default(0),
  subsistenceAllowance: real('subsistence_allowance').default(0),
  otherAllowances: real('other_allowances').default(0),
  mobileAllowance: real('mobile_allowance').default(0),
  managementAllowance: real('management_allowance').default(0),
  dailyWorkHours: integer('daily_work_hours').default(8),
  status: text('status').default('Active'),
  allowances: text('allowances', { mode: 'json' }), // JSON string
  role: text('role'),
  email: text('email'),
  shiftId: text('shift_id').references(() => attendanceShifts.id),
  managerId: text('manager_id'),
  departmentId: text('department_id').references(() => adminDepartments.id),
});

// 5. Attendance Records
export const attendanceRecords = sqliteTable('attendance_records', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().references(() => employees.id),
  timestamp: text('timestamp').notNull(),
  type: text('type').notNull(), // In, Out
  deviceId: text('device_id'),
  deviceName: text('device_name'),
  manual: integer('manual', { mode: 'boolean' }).default(false),
  note: text('note'),
});

// 6. Attendance Devices
export const attendanceDevices = sqliteTable('attendance_devices', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ipAddress: text('ip_address'),
  port: integer('port'),
  lastSync: text('last_sync'),
  status: text('status').default('Offline'),
});

// 7. Absence Types
export const absenceTypes = sqliteTable('absence_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  deductionRatio: real('deduction_ratio').default(1),
});

// 8. Absence Records
export const absenceRecords = sqliteTable('absence_records', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().references(() => employees.id),
  date: text('date').notNull(),
  absenceTypeId: text('absence_type_id').references(() => absenceTypes.id),
  note: text('note'),
});

// 9. Allowance Types
export const allowanceTypes = sqliteTable('allowance_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

// 10. Mission Types
export const missionTypes = sqliteTable('mission_types', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  allowanceAmount: real('allowance_amount'),
  allowances: text('allowances', { mode: 'json' }), // JSON string
});

// 11. Missions
export const missions = sqliteTable('missions', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().references(() => employees.id),
  projectId: text('project_id'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  missionTypeId: text('mission_type_id').references(() => missionTypes.id),
  status: text('status').default('Pending'),
  notes: text('notes'),
  allowances: text('allowances', { mode: 'json' }), // JSON string
});

// 12. Projects
export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  parentProjectId: text('parent_project_id'),
  clientName: text('client_name'),
  description: text('description'),
  details: text('details'),
  projectManagerId: text('project_manager_id'),
  teamLeaderId: text('team_leader_id'),
  consultantTlId: text('consultant_tl_id'),
  developerTlId: text('developer_tl_id'),
  phases: text('phases', { mode: 'json' }), // JSON string
  startDate: text('start_date'),
  endDate: text('end_date'),
  status: text('status').default('Active'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// 13. Project Tasks
export const projectTasks = sqliteTable('project_tasks', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull().references(() => projects.id),
  parentTaskId: text('parent_task_id'),
  title: text('title').notNull(),
  description: text('description'),
  phase: text('phase'),
  subPhase: text('sub_phase'),
  status: text('status').default('Pending'),
  creatorId: text('creator_id'),
  assignedToIds: text('assigned_to_ids', { mode: 'json' }), // JSON string
  startDate: text('start_date'),
  endDate: text('end_date'),
  estimatedHours: real('estimated_hours'),
  subTasks: text('sub_tasks', { mode: 'json' }), // JSON string
  attachments: text('attachments', { mode: 'json' }), // JSON string
  comments: text('comments', { mode: 'json' }), // JSON string
  workflowLog: text('workflow_log', { mode: 'json' }), // JSON string
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// 14. Transactions
export const transactions = sqliteTable('transactions', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().references(() => employees.id),
  month: text('month').notNull(), // YYYY-MM
  actualWorkDays: integer('actual_work_days'),
  basicSalary: real('basic_salary'),
  housingAllowance: real('housing_allowance'),
  transportAllowance: real('transport_allowance'),
  subsistenceAllowance: real('subsistence_allowance'),
  otherAllowances: real('other_allowances'),
  mobileAllowance: real('mobile_allowance'),
  managementAllowance: real('management_allowance'),
  missionAllowance: real('mission_allowance'),
  otherIncome: real('other_income'),
  overtimeHours: real('overtime_hours'),
  overtimeValue: real('overtime_value'),
  totalIncome: real('total_income'),
  socialInsurance: real('social_insurance'),
  salaryReceived: real('salary_received'),
  loans: real('loans'),
  bankReceived: real('bank_received'),
  otherDeductions: real('other_deductions'),
  deductionHours: real('deduction_hours'),
  departureDelayDeduction: real('departure_delay_deduction'),
  absenceDays: real('absence_days'),
  absenceDeduction: real('absence_deduction'),
  totalDeductions: real('total_deductions'),
  netSalary: real('net_salary'),
  status: text('status'),
  salaryIncrease: real('salary_increase'),
  notes: text('notes'),
  dailyWorkHours: integer('daily_work_hours'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// 15. Payroll Runs
export const payrollRuns = sqliteTable('payroll_runs', {
  id: text('id').primaryKey(),
  month: text('month').notNull(),
  status: text('status').default('Draft'),
  totalNet: real('total_net'),
  employeeCount: integer('employee_count'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// 16. Leave Requests
export const leaveRequests = sqliteTable('leave_requests', {
  id: text('id').primaryKey(),
  employeeId: text('employee_id').notNull().references(() => employees.id),
  managerId: text('manager_id'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  type: text('type').notNull(),
  reason: text('reason'),
  status: text('status').default('Pending'),
  reviewNote: text('review_note'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// 17. Payroll Results
export const payrollResults = sqliteTable('payroll_results', {
  id: text('id').primaryKey(),
  payrollRunId: text('payroll_run_id').notNull().references(() => payrollRuns.id, { onDelete: 'cascade' }),
  employeeId: text('employee_id').notNull(),
  employeeName: text('employee_name').notNull(),
  iqamaNumber: text('iqama_number'),
  workType: text('work_type'),
  paymentMethod: text('payment_method'),
  bankAccount: text('bank_account'),
  bankCode: text('bank_code'),
  basicSalary: real('basic_salary'),
  housingAllowance: real('housing_allowance'),
  grossBase: real('gross_base'),
  totalIncome: real('total_income'),
  overtimeValue: real('overtime_value'),
  absenceDeduction: real('absence_deduction'),
  totalDeductions: real('total_deductions'),
  salaryReceived: real('salary_received'),
  bankReceived: real('bank_received'),
  otherEarnings: real('other_earnings'),
  bankExportAmount: real('bank_export_amount'),
  cashExportAmount: real('cash_export_amount'),
  netSalary: real('net_salary'),
});

// 18. System Logs
export const systemLogs = sqliteTable('system_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  userName: text('user_name'),
  action: text('action').notNull(), // create, update, delete, login
  entity: text('entity'), // employees, projects, etc.
  entityId: text('entity_id'),
  details: text('details', { mode: 'json' }), // Before/After data or specific info
  timestamp: text('timestamp').default('CURRENT_TIMESTAMP'),
});

// 19. Files (Internal Storage)
export const appFiles = sqliteTable('app_files', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  mimeType: text('mime_type').notNull(),
  size: integer('size').notNull(),
  data: text('data'), // Store as base64 string for simplicity in SQLite or hex
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

