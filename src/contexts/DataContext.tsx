import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { 
  Employee, 
  Transaction, 
  PayrollRun, 
  AllowanceType, 
  AppUser, 
  AttendanceRecord, 
  AttendanceDevice, 
  AttendanceShift,
  AbsenceType,
  AbsenceRecord,
  MissionType,
  Mission,
  Project,
  ProjectTask,
  AdministrativeDepartment,
  LeaveRequest
} from '../types';
import { useAuth } from '../AuthContext';

interface DataContextType {
  employees: Employee[];
  transactions: Transaction[];
  payrollRuns: PayrollRun[];
  allowanceTypes: AllowanceType[];
  appUsers: AppUser[];
  attendanceRecords: AttendanceRecord[];
  attendanceDevices: AttendanceDevice[];
  attendanceShifts: AttendanceShift[];
  absenceTypes: AbsenceType[];
  absenceRecords: AbsenceRecord[];
  missionTypes: MissionType[];
  missions: Mission[];
  projects: Project[];
  projectTasks: ProjectTask[];
  adminDepartments: AdministrativeDepartment[];
  leaveRequests: LeaveRequest[];
  loading: boolean;
  error: any | null;
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType>({
  employees: [],
  transactions: [],
  payrollRuns: [],
  allowanceTypes: [],
  appUsers: [],
  attendanceRecords: [],
  attendanceDevices: [],
  attendanceShifts: [],
  absenceTypes: [],
  absenceRecords: [],
  missionTypes: [],
  missions: [],
  projects: [],
  projectTasks: [],
  adminDepartments: [],
  leaveRequests: [],
  loading: true,
  error: null,
  refreshData: async () => {},
});

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, profile } = useAuth();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  const [allowanceTypes, setAllowanceTypes] = useState<AllowanceType[]>([]);
  const [appUsers, setAppUsers] = useState<AppUser[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceDevices, setAttendanceDevices] = useState<AttendanceDevice[]>([]);
  const [attendanceShifts, setAttendanceShifts] = useState<AttendanceShift[]>([]);
  const [absenceTypes, setAbsenceTypes] = useState<AbsenceType[]>([]);
  const [absenceRecords, setAbsenceRecords] = useState<AbsenceRecord[]>([]);
  const [missionTypes, setMissionTypes] = useState<MissionType[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>([]);
  const [adminDepartments, setAdminDepartments] = useState<AdministrativeDepartment[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<any | null>(null);

  const refreshData = useCallback(async () => {
    if (!user) return;
    
    try {
      const fetchEntity = async (path: string) => {
        try {
          const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
          const res = await fetch(`${baseUrl}/${path}`);
          if (!res.ok) {
            console.error(`Failed to fetch ${path}: ${res.status} ${res.statusText}`);
            return null;
          }
          return await res.json();
        } catch (e) {
          console.error(`Network error fetching ${path}:`, e);
          return null;
        }
      };

      const [
        employeesData,
        transactionsData,
        payrollRunsData,
        allowanceTypesData,
        appUsersData,
        attendanceRecordsData,
        attendanceDevicesData,
        attendanceShiftsData,
        absenceTypesData,
        absenceRecordsData,
        missionTypesData,
        missionsData,
        projectsData,
        projectTasksData,
        adminDepartmentsData,
        leaveRequestsData
      ] = await Promise.all([
        fetchEntity('employees'),
        fetchEntity('transactions'),
        fetchEntity('payroll-runs'),
        fetchEntity('allowance-types'),
        fetchEntity('app-users'),
        fetchEntity('attendance-records'),
        fetchEntity('attendance-devices'),
        fetchEntity('attendance-shifts'),
        fetchEntity('absence-types'),
        fetchEntity('absence-records'),
        fetchEntity('mission-types'),
        fetchEntity('missions'),
        fetchEntity('projects'),
        fetchEntity('project-tasks'),
        fetchEntity('admin-departments'),
        fetchEntity('leave-requests')
      ]);

      if (employeesData !== null) setEmployees(employeesData);
      if (transactionsData !== null) setTransactions(transactionsData);
      if (payrollRunsData !== null) setPayrollRuns(payrollRunsData);
      if (allowanceTypesData !== null) setAllowanceTypes(allowanceTypesData);
      if (appUsersData !== null) setAppUsers(appUsersData);
      if (attendanceRecordsData !== null) setAttendanceRecords(attendanceRecordsData);
      if (attendanceDevicesData !== null) setAttendanceDevices(attendanceDevicesData);
      if (attendanceShiftsData !== null) setAttendanceShifts(attendanceShiftsData);
      if (absenceTypesData !== null) setAbsenceTypes(absenceTypesData);
      if (absenceRecordsData !== null) setAbsenceRecords(absenceRecordsData);
      if (missionTypesData !== null) setMissionTypes(missionTypesData);
      if (missionsData !== null) setMissions(missionsData);
      if (projectsData !== null) setProjects(projectsData);
      if (projectTasksData !== null) setProjectTasks(projectTasksData);
      if (adminDepartmentsData !== null) setAdminDepartments(adminDepartmentsData);
      if (leaveRequestsData !== null) setLeaveRequests(leaveRequestsData);
      
      setError(null);
    } catch (err: any) {
      console.error('Data refresh failed', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshData();
      // Set up polling for "real-time" effect every 30 seconds
      const interval = setInterval(refreshData, 30000);
      return () => clearInterval(interval);
    } else {
      setLoading(false);
    }
  }, [user, refreshData]);

  return (
    <DataContext.Provider value={{ 
      employees, 
      transactions, 
      payrollRuns, 
      allowanceTypes, 
      appUsers, 
      attendanceRecords,
      attendanceDevices,
      attendanceShifts,
      absenceTypes,
      absenceRecords,
      missionTypes,
      missions,
      projects,
      projectTasks,
      adminDepartments,
      leaveRequests,
      loading, 
      error,
      refreshData
    }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => useContext(DataContext);
