import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Play, 
  CheckCircle2, 
  Lock, 
  FileSpreadsheet,
  Eye,
  ChevronLeft,
  X,
  Calendar
} from 'lucide-react';
import { db, collection, setDoc, doc, query, where, getDocs, OperationType, handleFirestoreError, writeBatch } from '../../firebase';
import { useData } from '../../contexts/DataContext';
import { Employee, PayrollRun, PayrollResult, Transaction } from '../../types';
import { formatCurrency, cn } from '../../lib/utils';
import { calculatePayrollDetails } from '../../lib/payrollUtils';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import { getDay } from 'date-fns';

import { useLanguage } from '../../contexts/LanguageContext';

export const PayrollRuns: React.FC = () => {
  const { 
    payrollRuns: runs, 
    employees: allEmployees, 
    transactions: allTransactions,
    missions: allMissions,
    missionTypes,
    absenceRecords: allAbsences,
    absenceTypes,
    attendanceRecords: allAttendance,
    attendanceShifts,
    refreshData
  } = useData();
  const { t, language } = useLanguage();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [results, setResults] = useState<PayrollResult[]>([]);
  const isRtl = language === 'ar';
  
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  const calculatePayroll = async () => {
    // ... logic remains same ...
    const runDocRef = doc(collection(db, 'payrollRuns'));
    const runId = runDocRef.id;
    
    const employees = allEmployees.filter(e => e.status === 'Active');
    const transactions = allTransactions.filter(t => t.month === month);

    const year = parseInt(month.split('-')[0]);
    const mNumber = parseInt(month.split('-')[1]);
    const lastDay = new Date(year, mNumber, 0).getDate();

    const batch = writeBatch(db);
    let totalNet = 0;

    const results: PayrollResult[] = employees
      .map(emp => {
        const empTrans = transactions.find(t => t.employeeId === emp.id);
        const shift = attendanceShifts.find(s => s.id === emp.shiftId) || attendanceShifts[0];

        let autoAbsenceDays = 0;
        let missionAllowance = 0;

        for (let d = 1; d <= lastDay; d++) {
          const dateStr = `${month}-${String(d).padStart(2, '0')}`;
          const targetDate = new Date(dateStr);
          const dayOfWeek = getDay(targetDate);
          
          const isWorkDay = shift?.workDays.includes(dayOfWeek);
          if (!isWorkDay) continue;

          const hasAttendance = allAttendance.some(a => a.employeeId === emp.id && a.timestamp.startsWith(dateStr));
          const mission = allMissions.find(m => m.employeeId === emp.id && m.status === 'Approved' && dateStr >= m.startDate && dateStr <= m.endDate);
          const customAbsence = allAbsences.find(a => a.employeeId === emp.id && a.date === dateStr);

          if (!hasAttendance && !mission) {
            if (customAbsence) {
              const aType = absenceTypes.find(at => at.id === customAbsence.absenceTypeId);
              if (aType) autoAbsenceDays += aType.deductionRatio;
            } else {
              autoAbsenceDays++;
            }
          }
           if (mission) {
            const dailySum = (mission.allowances || []).filter(a => a.type === 'Daily').reduce((sum, a) => sum + a.amount, 0);
            missionAllowance += dailySum;
            if (dateStr === mission.startDate) {
              const onceSum = (mission.allowances || []).filter(a => a.type === 'Once').reduce((sum, a) => sum + a.amount, 0);
              missionAllowance += onceSum;
            }
          }
        }

        const details = calculatePayrollDetails({
          ...(empTrans || {
            basicSalary: emp.basicSalary,
            housingAllowance: emp.housingAllowance,
            transportAllowance: emp.transportAllowance,
            subsistenceAllowance: emp.subsistenceAllowance,
            otherAllowances: emp.otherAllowances,
            mobileAllowance: emp.mobileAllowance,
            managementAllowance: emp.managementAllowance,
            dailyWorkHours: emp.dailyWorkHours || 8,
          }),
          absenceDays: (empTrans?.absenceDays || 0) + autoAbsenceDays,
          missionAllowance: (empTrans?.missionAllowance || 0) + missionAllowance,
          overtimeBaseSalary: emp.basicSalary,
          paymentMethod: emp.paymentMethod
        });
      
      totalNet += details.netSalary;
      const resultDocRef = doc(collection(db, 'payrollResults'));
      const result: PayrollResult = {
        id: resultDocRef.id,
        payrollRunId: runId,
        employeeId: emp.employeeId || emp.id,
        employeeName: emp.name,
        iqamaNumber: emp.iqamaNumber || '',
        workType: emp.workType || 'Full time',
        paymentMethod: emp.paymentMethod,
        bankAccount: emp.bankAccount || '',
        bankCode: emp.bankCode || '',
        basicSalary: details.basicSalary,
        housingAllowance: details.housingAllowance,
        grossBase: details.grossBase,
        totalIncome: details.totalIncome,
        overtimeValue: details.overtimeValue,
        absenceDeduction: details.absenceDeduction,
        totalDeductions: details.totalDeductions,
        salaryReceived: details.salaryReceived,
        bankReceived: details.bankReceived,
        otherEarnings: details.otherEarnings,
        bankExportAmount: details.bankExportAmount,
        cashExportAmount: details.cashExportAmount,
        netSalary: details.netSalary
      };
      batch.set(resultDocRef, result);
      return result;
    });

    const run: PayrollRun = { id: runId, month, status: 'Draft', totalNet, employeeCount: employees.length, updatedAt: new Date().toISOString() };
    batch.set(runDocRef, run);
    try {
      await batch.commit();
      await refreshData();
      setIsModalOpen(false);
    } catch (err: any) {
      alert(t('common.error') + ": " + err.message);
    }
  };

  const fetchResults = async (runId: string) => {
    const q = query(collection(db, 'payrollResults'), where('payrollRunId', '==', runId));
    const snap = await getDocs(q);
    setResults(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PayrollResult)));
  };

  const updateStatus = async (run: PayrollRun, newStatus: PayrollRun['status']) => {
    await setDoc(doc(db, 'payrollRuns', run.id), { ...run, status: newStatus }, { merge: true });
    await refreshData();
  };

  const exportToExcel = (run: PayrollRun, results: PayrollResult[]) => {
    const employeeData = results.map((r) => ({
      'ID': r.employeeId,
      'Name': r.employeeName,
      'IQAMA/ID': r.iqamaNumber || '',
      'Basic': r.basicSalary,
      'Net': r.netSalary
    }));
    const ws = XLSX.utils.json_to_sheet(employeeData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Payroll");
    XLSX.writeFile(wb, `Payroll_${run.month}.xlsx`);
  };

  const sortedRuns = useMemo(() => {
    return [...runs].sort((a, b) => b.month.localeCompare(a.month));
  }, [runs]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-6 rounded-none border border-gray-100 dark:border-slate-800 transition-colors">
        <h3 className="text-xl font-black text-gray-900 dark:text-white">
          {isRtl ? 'مسير الرواتب الشهري' : 'Monthly Payroll Runs'}
        </h3>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-none transition-all shadow-lg shadow-blue-200 dark:shadow-none"
        >
          <Play className="w-5 h-5" />
          <span>{isRtl ? 'احتساب رواتب شهر جديد' : 'New Payroll Run'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sortedRuns.map((run) => (
          <div key={run.id} className="bg-white dark:bg-slate-900 p-6 rounded-none border border-gray-100 dark:border-slate-800 shadow-none transition-all group">
            <div className="flex justify-between items-start mb-6">
              <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/20 rounded-none flex items-center justify-center text-blue-600 dark:text-blue-400">
                <Calendar className="w-7 h-7" />
              </div>
              <div className={cn(
                "px-4 py-1.5 rounded-none text-xs font-black border",
                run.status === 'Approved' ? "bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/20" :
                run.status === 'Draft' ? "bg-blue-50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/20" : 
                "bg-orange-50 dark:bg-orange-900/10 text-orange-600 dark:text-orange-400 border-orange-100 dark:border-orange-900/20"
              )}>
                {run.status}
              </div>
            </div>
            
            <h4 className="text-2xl font-black text-gray-900 dark:text-white mb-1">{run.month}</h4>
            <p className="text-sm text-gray-400 font-medium mb-6">
              {run.employeeCount} {isRtl ? 'موظف تم احتسابهم' : 'Employees calculated'}
            </p>
            
            <div className="p-4 bg-gray-50 dark:bg-slate-800/50 rounded-none mb-6">
              <p className="text-xs text-gray-400 font-bold mb-1 uppercase tracking-wider">{isRtl ? 'إجمالي الصافي' : 'Total Net'}</p>
              <p className="text-xl font-black text-gray-900 dark:text-white">{formatCurrency(run.totalNet)}</p>
            </div>

            <div className="flex gap-2">
              <button 
                onClick={() => { setSelectedRun(run); fetchResults(run.id); }}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-none text-gray-600 dark:text-gray-300 font-bold hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>{isRtl ? 'عرض' : 'View'}</span>
              </button>
              {run.status === 'Draft' && (
                <button 
                  onClick={() => updateStatus(run, 'Approved')}
                  className="flex-1 flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-none font-bold hover:bg-emerald-700 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isRtl ? 'اعتماد' : 'Approve'}</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Details Modal */}
      <AnimatePresence>
        {selectedRun && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedRun(null)} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm dark:bg-black/60" />
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="relative bg-white dark:bg-slate-900 w-full max-w-5xl h-[80vh] rounded-none shadow-2xl overflow-hidden flex flex-col border border-gray-100 dark:border-slate-800">
              <div className="p-8 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/50">
                <div>
                  <h3 className="text-2xl font-black text-gray-900 dark:text-white">
                    {isRtl ? `تفاصيل مسير ${selectedRun.month}` : `Payroll Details of ${selectedRun.month}`}
                  </h3>
                  <p className="text-sm text-gray-400 font-medium">{t('common.status')}: {selectedRun.status}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => exportToExcel(selectedRun, results)}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white font-bold rounded-none hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 dark:shadow-none"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                    <span>{isRtl ? 'تصدير ملف البنك' : 'Export Bank File'}</span>
                  </button>
                  <button onClick={() => setSelectedRun(null)} className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-none transition-colors"><X className="w-6 h-6 text-gray-400" /></button>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-8">
                <table className={cn("w-full", isRtl ? "text-right" : "text-left")}>
                  <thead className="sticky top-0 bg-white dark:bg-slate-900 z-10">
                    <tr className="border-b border-gray-100 dark:border-slate-800">
                      <th className="pb-4 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{t('common.name')}</th>
                      <th className="pb-4 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{isRtl ? 'الأساسي' : 'Basic'}</th>
                      <th className="pb-4 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{isRtl ? 'إجمالي الاستحقاقات' : 'Earnings'}</th>
                      <th className="pb-4 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{isRtl ? 'إجمالي الاستقطاعات' : 'Deductions'}</th>
                      <th className="pb-4 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{isRtl ? 'الصافي' : 'Net'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
                    {results.map((r) => (
                      <tr key={r.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-4 font-bold text-gray-900 dark:text-gray-100 tracking-tight">{r.employeeName}</td>
                        <td className="py-4 text-gray-600 dark:text-gray-400">{formatCurrency(r.basicSalary)}</td>
                        <td className="py-4 text-emerald-600 dark:text-emerald-400 font-bold">+{formatCurrency(r.totalIncome)}</td>
                        <td className="py-4 text-red-600 dark:text-red-400 font-bold">-{formatCurrency(r.totalDeductions)}</td>
                        <td className="py-4 font-black text-gray-900 dark:text-white">{formatCurrency(r.netSalary)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Calculation Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsModalOpen(false)} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm dark:bg-black/60" />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-white dark:bg-slate-900 w-full max-w-md rounded-none shadow-2xl p-8 border border-gray-100 dark:border-slate-800">
              <h3 className="text-2xl font-black text-gray-900 dark:text-white mb-6 text-center">
                {isRtl ? 'احتساب رواتب شهر جديد' : 'Calculate New Monthly Payroll'}
              </h3>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-bold text-gray-500 dark:text-gray-400 mx-2">{isRtl ? 'اختر الشهر' : 'Select Month'}</label>
                  <input type="month" className="w-full px-5 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-none focus:ring-2 focus:ring-blue-500 outline-none font-medium dark:text-white" value={month} onChange={(e) => setMonth(e.target.value)} />
                </div>
                <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-none border border-blue-100 dark:border-blue-900/30">
                  <p className="text-sm text-blue-700 dark:text-blue-400 font-medium leading-relaxed">
                    {isRtl ? 'سيقوم النظام بسحب جميع الموظفين النشطين واحتساب رواتبهم بناءً على الحركات المسجلة لهذا الشهر.'
                          : 'The system will pull all active employees and calculate their salaries based on the recorded transactions for this month.'}
                  </p>
                </div>
                <button 
                  onClick={calculatePayroll}
                  className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-none transition-all shadow-lg shadow-blue-200 dark:shadow-none"
                >
                  {isRtl ? 'بدء الاحتساب الآن' : 'Start Calculation'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
