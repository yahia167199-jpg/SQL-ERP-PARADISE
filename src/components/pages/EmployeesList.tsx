import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  MoreVertical, 
  Edit2, 
  Trash2, 
  UserPlus,
  Filter,
  Download,
  Upload,
  X as CloseIcon,
  FileSpreadsheet
} from 'lucide-react';
import { db, collection, setDoc, doc, deleteDoc, OperationType, handleFirestoreError, writeBatch } from '../../firebase';
import { useData } from '../../contexts/DataContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Employee, Allowance, AllowanceType } from '../../types';
import { formatCurrency, cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import { usePermissions } from '../../hooks/usePermissions';

export const EmployeesList: React.FC = () => {
  const { employees, allowanceTypes, attendanceShifts, adminDepartments, refreshData } = useData();
  const { t, language } = useLanguage();
  const { theme } = useTheme();
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string | 'bulk', show: boolean }>({ id: '', show: false });
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Form State
  const [formData, setFormData] = useState<Omit<Employee, 'id'>>({
    employeeId: '',
    name: '',
    iqamaNumber: '',
    nationality: '',
    jobTitle: '',
    joinDate: '',
    workType: 'Full time',
    bankAccount: '',
    bankCode: '',
    basicSalary: 0,
    housingAllowance: 0,
    transportAllowance: 0,
    subsistenceAllowance: 0,
    otherAllowances: 0,
    mobileAllowance: 0,
    managementAllowance: 0,
    dailyWorkHours: 8,
    status: 'Active',
    paymentMethod: 'Bank',
    allowances: [],
    email: '',
    shiftId: '',
    managerId: '',
    departmentId: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const id = editingEmployee?.id || doc(collection(db, 'employees')).id;
      
      // Sanitize optional foreign keys: convert empty strings to null
      const sanitizedData = {
        ...formData,
        shiftId: formData.shiftId || null,
        managerId: formData.managerId || null,
        departmentId: formData.departmentId || null
      };

      await setDoc(doc(db, 'employees', id), sanitizedData);
      await refreshData();
      setIsModalOpen(false);
      setEditingEmployee(null);
      resetForm();
      alert('تم حفظ البيانات بنجاح');
    } catch (error: any) {
      console.error('Failed to save employee:', error);
      alert('فشل في حفظ البيانات: ' + error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      employeeId: '',
      name: '',
      iqamaNumber: '',
      nationality: '',
      jobTitle: '',
      joinDate: '',
      workType: 'Full time',
      bankAccount: '',
      bankCode: '',
      basicSalary: 0,
      housingAllowance: 0,
      transportAllowance: 0,
      subsistenceAllowance: 0,
      otherAllowances: 0,
      mobileAllowance: 0,
      managementAllowance: 0,
      dailyWorkHours: 8,
      status: 'Active',
      paymentMethod: 'Bank',
      allowances: [],
      email: '',
      shiftId: '',
      managerId: '',
      departmentId: ''
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const batch = writeBatch(db);
    selectedIds.forEach(id => {
      batch.delete(doc(db, 'employees', id));
    });
    await batch.commit();
    await refreshData();
    setSelectedIds([]);
    setDeleteConfirm({ id: '', show: false });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredEmployees.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredEmployees.map(e => e.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleAddAllowance = () => {
    setFormData({
      ...formData,
      allowances: [...formData.allowances, { id: crypto.randomUUID(), type: '', amount: 0 }]
    });
  };

  const handleRemoveAllowance = (index: number) => {
    const newAllowances = [...formData.allowances];
    newAllowances.splice(index, 1);
    setFormData({ ...formData, allowances: newAllowances });
  };

  const handleAllowanceChange = (index: number, field: keyof Allowance, value: string | number) => {
    const newAllowances = [...formData.allowances];
    newAllowances[index] = { ...newAllowances[index], [field]: value };
    setFormData({ ...formData, allowances: newAllowances });
  };

  const handleExportExcel = () => {
    const data = employees.map((emp, index) => ({
      'ت عام': index + 1,
      'ت': index + 1,
      'رقم الموظف': emp.employeeId || '',
      'الرقم القومي': emp.iqamaNumber || '',
      'الراتب الاساسي': emp.basicSalary,
      'بدل سكن': emp.housingAllowance || 0,
      'بدل نقل': emp.transportAllowance || 0,
      'بدل إعاشه': emp.subsistenceAllowance || 0,
      'بدل جوال': emp.mobileAllowance || 0,
      'بدل ادارة': emp.managementAllowance || 0,
      'بدلات اخرى': emp.otherAllowances || 0,
      'الايبــــــــــان': emp.bankAccount || '',
      'كود البنك': emp.bankCode || '',
      'ساعات العمل اليومية': emp.dailyWorkHours || 8,
      'طريقة الاستلام': emp.paymentMethod === 'Bank' ? 'استلام بنك' : 'استلام راتب',
      'الإسم': emp.name,
      'الجنسية': emp.nationality || '',
      'المسمى الوظيفي': emp.jobTitle || '',
      'بداية العمل': emp.joinDate || '',
      'نوع الدوام': emp.workType || 'Full time',
      'المجموع': emp.basicSalary + (emp.housingAllowance || 0) + (emp.transportAllowance || 0) + 
                 (emp.subsistenceAllowance || 0) + (emp.otherAllowances || 0) + 
                 (emp.mobileAllowance || 0) + (emp.managementAllowance || 0) +
                 (emp.allowances || []).reduce((sum, a) => sum + a.amount, 0),
      'الحالة': emp.status === 'Active' ? 'نشط' : 'غير نشط'
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    XLSX.writeFile(wb, "Salarix_Employees_Master.xlsx");
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataArr = evt.target?.result;
      const wb = XLSX.read(dataArr, { type: 'binary', cellDates: true });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws) as any[];

      const parseExcelDate = (val: any) => {
        if (!val) return '';
        if (val instanceof Date) return val.toISOString().split('T')[0];
        if (typeof val === 'number') {
          const date = new Date(Math.round((val - 25569) * 86400 * 1000));
          return date.toISOString().split('T')[0];
        }
        return String(val);
      };

      const batch = writeBatch(db);
      data.forEach((row) => {
        const docRef = doc(collection(db, 'employees'));
        const allowances: Allowance[] = [];
        
        let paymentMethod: 'Bank' | 'Cash' = 'Bank';
        const pMethodRaw = row['نوع استلام الراتب'] || row['طريقة الاستلام'] || '';
        if (pMethodRaw === 'استلام راتب' || pMethodRaw === 'Cash') {
          paymentMethod = 'Cash';
        }

        batch.set(docRef, {
          employeeId: String(row['رقم الموظف'] || row['الرقم الوظيفي'] || ''),
          name: row['الإسم'] || row['اسم الموظف'] || row['الاسم'] || 'بدون اسم',
          iqamaNumber: String(row['الرقم القومي'] || row['رقم القومي'] || row['رقم الأقامة'] || row['رقم الإقامة'] || ''),
          nationality: row['الجنسية'] || '',
          jobTitle: row['المسمى الوظيفي'] || row['الوظيفة'] || row['المهنة'] || '',
          joinDate: parseExcelDate(row['بداية العمل']),
          workType: (row['نوع الدوام'] === 'Part time' || row['نوع الدوام'] === 'دوام جزئي') ? 'Part time' : 'Full time',
          bankAccount: row['الايبــــــــــان'] || row['رقم الحساب (IBAN)'] || '',
          bankCode: row['كود البنك'] || row['البنك'] || '',
          paymentMethod: paymentMethod,
          basicSalary: Number(row['الراتب الاساسي'] || row['الراتب الأساسي']) || 0,
          housingAllowance: Number(row['بدل سكن']) || 0,
          transportAllowance: Number(row['بدل نقل']) || 0,
          subsistenceAllowance: Number(row['بدل إعاشه']) || 0,
          otherAllowances: Number(row['بدلات اخرى']) || 0,
          mobileAllowance: Number(row['بدل جوال']) || 0,
          managementAllowance: Number(row['بدل ادارة']) || 0,
          dailyWorkHours: Number(row['ساعات العمل اليومية'] || row['ساعات العمل']) || 8,
          status: (row['الحالة'] === 'نشط' || row['Status'] === 'Active') ? 'Active' : 'Inactive',
          allowances: allowances,
          email: row['البريد الإلكتروني'] || ''
        });
      });

      await batch.commit();
      await refreshData();
      alert('تم استيراد البيانات بنجاح');
    };
    reader.readAsBinaryString(file);
  };

  const { canView, canCreate, canEdit, canDelete, canExport, allowedDepartments, isSuperAdmin } = usePermissions();

  const handleEdit = (emp: Employee) => {
    if (!canEdit('employees')) return;
    setEditingEmployee(emp);
    setFormData({ 
      ...emp,
      allowances: (emp.allowances || []).map(a => ({ ...a, id: a.id || crypto.randomUUID() }))
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!canDelete('employees')) return;
    await deleteDoc(doc(db, 'employees', id));
    await refreshData();
    setDeleteConfirm({ id: '', show: false });
  };

  const filteredEmployees = useMemo(() => {
    return employees.filter(e => {
      // 1. Department filter
      if (!isSuperAdmin) {
         if (!allowedDepartments.includes(e.departmentId || '')) {
             return false;
         }
      }

      // 2. Search filter
      const matchesSearch = (e.name?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
                            (e.jobTitle?.toLowerCase() || '').includes(searchTerm.toLowerCase());
      
      return matchesSearch;
    });
  }, [employees, searchTerm, allowedDepartments, isSuperAdmin]);

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className={cn("absolute top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5", language === 'ar' ? "right-4" : "left-4")} />
          <input 
            type="text" 
            placeholder={language === 'ar' ? "البحث عن موظف أو قسم..." : "Search employees..."}
            className="w-full px-12 py-3 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-none focus:ring-2 focus:ring-blue-500 outline-none transition-all font-medium shadow-none dark:text-white"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          {(selectedIds.length > 0 && canDelete('employees')) && (
            <button 
              onClick={() => setDeleteConfirm({ id: 'bulk', show: true })}
              className="flex items-center gap-2 px-4 py-3 bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 font-bold rounded-none hover:bg-red-100 transition-all border border-red-100 dark:border-red-900/20"
            >
              <Trash2 className="w-5 h-5" />
              <span>{language === 'ar' ? `حذف المحدد (${selectedIds.length})` : `Delete Selected (${selectedIds.length})`}</span>
            </button>
          )}
          {canCreate('employees') && (
            <label className="cursor-pointer p-3 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-none text-gray-500 dark:text-gray-400 hover:bg-gray-50 transition-colors shadow-none flex items-center gap-2 font-bold">
              <Upload className="w-5 h-5" />
              <span className="hidden md:inline">{language === 'ar' ? 'استيراد' : 'Import'}</span>
              <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImportExcel} />
            </label>
          )}
          {canExport('employees') && (
            <button 
              onClick={handleExportExcel}
              className="p-3 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-none text-gray-500 dark:text-gray-400 hover:bg-gray-50 transition-colors shadow-none flex items-center gap-2 font-bold"
            >
              <Download className="w-5 h-5" />
              <span className="hidden md:inline">{language === 'ar' ? 'تصدير' : 'Export'}</span>
            </button>
          )}
          {canCreate('employees') && (
            <button 
              onClick={() => { setEditingEmployee(null); setIsModalOpen(true); }}
              className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-none transition-all shadow-lg shadow-blue-200 dark:shadow-none"
            >
              <UserPlus className="w-5 h-5" />
              <span>{language === 'ar' ? 'إضافة موظف' : 'Add Employee'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-none shadow-none border border-gray-100 dark:border-slate-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className={cn("w-full", language === 'ar' ? "text-right" : "text-left")}>
            <thead>
              <tr className="bg-gray-50/50 dark:bg-slate-800/50 border-b border-gray-100 dark:border-slate-800">
                <th className="px-8 py-5">
                  <input 
                    type="checkbox" 
                    className="w-5 h-5 rounded-none border-gray-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 dark:bg-slate-900"
                    checked={selectedIds.length === filteredEmployees.length && filteredEmployees.length > 0}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-8 py-5 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider">{t('common.name')}</th>
                <th className="px-8 py-5 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider">{language === 'ar' ? 'القسم الإداري' : 'Department'}</th>
                <th className="px-8 py-5 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider">{language === 'ar' ? 'الراتب الأساسي' : 'Basic Salary'}</th>
                <th className="px-8 py-5 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider">{t('common.status')}</th>
                <th className="px-8 py-5 text-sm font-black text-gray-400 dark:text-gray-500 uppercase tracking-wider">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
              {filteredEmployees.map((emp) => (
                <tr key={emp.id} className={cn("hover:bg-gray-50/50 dark:hover:bg-slate-800/50 transition-colors group", selectedIds.includes(emp.id) && "bg-blue-50/30 dark:bg-blue-900/10")}>
                  <td className="px-8 py-5">
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 rounded-none border-gray-300 dark:border-slate-700 text-blue-600 focus:ring-blue-500 dark:bg-slate-900"
                      checked={selectedIds.includes(emp.id)}
                      onChange={() => toggleSelect(emp.id)}
                    />
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 rounded-none flex items-center justify-center text-blue-600 dark:text-blue-400 font-black text-lg">
                        {emp.name ? emp.name[0] : '?'}
                      </div>
                      <div>
                        <p className="font-black text-gray-900 dark:text-gray-100">{emp.name}</p>
                        <p className="text-xs text-gray-400 font-medium">{emp.email || (language === 'ar' ? 'لا يوجد بريد' : 'No email')}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <span className="px-4 py-1.5 bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 rounded-none text-[10px] font-black border border-blue-100 dark:border-blue-900/30 uppercase tracking-tight">
                      {adminDepartments.find(d => d.id === emp.departmentId)?.name || (language === 'ar' ? 'غير محدد' : 'Not set')}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <p className="font-black text-gray-900 dark:text-gray-100">{formatCurrency(emp.basicSalary)}</p>
                    <p className="text-xs text-gray-400 font-medium">{language === 'ar' ? 'بدلات' : 'Allowances'}: {formatCurrency((emp.allowances || []).reduce((sum, a) => sum + a.amount, 0))}</p>
                  </td>
                  <td className="px-8 py-5">
                    <div className={cn(
                      "inline-flex items-center gap-2 px-3 py-1 rounded-none border text-xs font-black",
                      emp.status === 'Active' ? "bg-emerald-50 dark:bg-emerald-900/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/20" :
                      emp.status === 'End of Service' ? "bg-red-50 dark:bg-red-900/10 text-red-600 dark:text-red-400 border-red-100 dark:border-red-900/20" :
                      emp.status === 'Leave' ? "bg-blue-50 dark:bg-blue-900/10 text-blue-600 dark:text-blue-400 border-blue-100 dark:border-blue-900/20" :
                      "bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-400 border-gray-100 dark:border-slate-700"
                    )}>
                      {emp.status === 'Active' ? (language === 'ar' ? 'نشط' : 'Active') : 
                       emp.status === 'End of Service' ? (language === 'ar' ? 'إنهاء خدمات' : 'End of Service') :
                       emp.status === 'Leave' ? (language === 'ar' ? 'إجازة' : 'Leave') : (language === 'ar' ? 'غير نشط' : 'Inactive')}
                    </div>
                  </td>
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {canEdit('employees') && (
                        <button 
                          onClick={() => handleEdit(emp)}
                          className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-none transition-colors border border-transparent hover:border-blue-100"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete('employees') && (
                        <button 
                          onClick={() => setDeleteConfirm({ id: emp.id, show: true })}
                          className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-none transition-colors border border-transparent hover:border-red-100"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white dark:bg-slate-900 w-full max-w-2xl rounded-none shadow-2xl overflow-hidden border border-gray-100 dark:border-slate-800"
            >
              <div className="p-8 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between bg-gray-50/50 dark:bg-slate-800/50">
                <h3 className="text-2xl font-black text-gray-900 dark:text-white">
                  {editingEmployee ? (language === 'ar' ? 'تعديل بيانات الموظف' : 'Edit Employee') : (language === 'ar' ? 'إضافة موظف جديد' : 'Add New Employee')}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-none transition-colors">
                  <CloseIcon className="w-6 h-6 text-gray-400" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className={cn("text-sm font-bold text-gray-500 dark:text-gray-400 mx-2", language === 'ar' ? "text-right" : "text-left")}>{language === 'ar' ? 'الرقم الوظيفي' : 'Employee ID'}</label>
                    <input 
                      required
                      className="w-full px-5 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-none focus:ring-2 focus:ring-blue-500 outline-none font-medium dark:text-white"
                      value={formData.employeeId || ''}
                      onChange={(e) => setFormData({...formData, employeeId: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className={cn("text-sm font-bold text-gray-500 dark:text-gray-400 mx-2", language === 'ar' ? "text-right" : "text-left")}>{language === 'ar' ? 'الإسم' : 'Name'}</label>
                    <input 
                      required
                      className="w-full px-5 py-3 bg-gray-50 dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-none focus:ring-2 focus:ring-blue-500 outline-none font-medium dark:text-white"
                      value={formData.name || ''}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">البريد الإلكتروني (لتسجيل الدخول)</label>
                    <input 
                      type="email"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium text-left"
                      dir="ltr"
                      value={formData.email || ''}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      placeholder="employee@company.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">الرقم القومي</label>
                    <input 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.iqamaNumber || ''}
                      onChange={(e) => setFormData({...formData, iqamaNumber: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">الجنسية</label>
                    <input 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.nationality || ''}
                      onChange={(e) => setFormData({...formData, nationality: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">المسمى الوظيفي</label>
                    <input 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.jobTitle || ''}
                      onChange={(e) => setFormData({...formData, jobTitle: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بداية العمل</label>
                    <input 
                      type="date"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.joinDate || ''}
                      onChange={(e) => setFormData({...formData, joinDate: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">نوع الدوام</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.workType}
                      onChange={(e) => setFormData({...formData, workType: e.target.value as any})}
                    >
                      <option value="Full time">تفرغ كامل (Full time)</option>
                      <option value="Part time">دوام جزئي (Part time)</option>
                    </select>
                  </div>
                   <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">القسم الإداري</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.departmentId || ''}
                      onChange={(e) => setFormData({...formData, departmentId: e.target.value})}
                    >
                      <option value="">اختر القسم...</option>
                      {adminDepartments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">نوع استلام الراتب</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.paymentMethod}
                      onChange={(e) => setFormData({...formData, paymentMethod: e.target.value as any})}
                    >
                      <option value="Bank">استلام بنك</option>
                      <option value="Cash">استلام راتب</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">ساعات العمل اليومية</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.dailyWorkHours || 8}
                      onChange={(e) => setFormData({...formData, dailyWorkHours: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">كود البنك</label>
                    <input 
                      placeholder="مثال: NCBK, RJHI"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.bankCode || ''}
                      onChange={(e) => setFormData({...formData, bankCode: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">الايبــــــــــان</label>
                    <input 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.bankAccount || ''}
                      onChange={(e) => setFormData({...formData, bankAccount: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">الراتب الاساسي</label>
                    <input 
                      type="number"
                      required
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.basicSalary || 0}
                      onChange={(e) => setFormData({...formData, basicSalary: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدل سكن</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.housingAllowance || 0}
                      onChange={(e) => setFormData({...formData, housingAllowance: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدل نقل</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.transportAllowance || 0}
                      onChange={(e) => setFormData({...formData, transportAllowance: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدل إعاشه</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.subsistenceAllowance || 0}
                      onChange={(e) => setFormData({...formData, subsistenceAllowance: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدل جوال</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.mobileAllowance || 0}
                      onChange={(e) => setFormData({...formData, mobileAllowance: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدل ادارة</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.managementAllowance || 0}
                      onChange={(e) => setFormData({...formData, managementAllowance: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">حالة الموظف</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.status}
                      onChange={(e) => setFormData({...formData, status: e.target.value as any})}
                    >
                      <option value="Active">نشط</option>
                      <option value="Inactive">غير نشط</option>
                      <option value="End of Service">إنهاء خدمات</option>
                      <option value="Leave">إجازة</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">بدلات اخرى</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.otherAllowances || 0}
                      onChange={(e) => setFormData({...formData, otherAllowances: Number(e.target.value) || 0})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">جدول الدوام</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.shiftId}
                      onChange={(e) => setFormData({...formData, shiftId: e.target.value})}
                    >
                      <option value="">اختر الجدول...</option>
                      {attendanceShifts.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-500 mr-2">مدير الموظف (المسؤول المباشر)</label>
                    <select 
                      className="w-full px-5 py-3 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none font-medium"
                      value={formData.managerId}
                      onChange={(e) => setFormData({...formData, managerId: e.target.value})}
                    >
                      <option value="">لا يوجد مدير (مدير أعلى)</option>
                      {employees.filter(e => e.id !== editingEmployee?.id).map(emp => (
                        <option key={emp.id} value={emp.id}>{emp.name} ({emp.jobTitle})</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-bold text-gray-500 mr-2">بدلات إضافية (مخصصة)</label>
                      <button 
                        type="button"
                        onClick={handleAddAllowance}
                        className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-bold hover:bg-blue-100 transition-colors flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        إضافة بدل
                      </button>
                    </div>
                    <div className="space-y-3">
                      {formData.allowances.map((allowance, index) => (
                        <div key={allowance.id || index} className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border border-gray-100">
                          <select 
                            className="flex-1 bg-white px-4 py-2 rounded-xl border border-gray-100 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500"
                            value={allowance.type}
                            onChange={(e) => handleAllowanceChange(index, 'type', e.target.value)}
                          >
                            <option value="">اختر نوع البدل...</option>
                            {allowanceTypes.map(t => (
                              <option key={t.id} value={t.name}>{t.name}</option>
                            ))}
                          </select>
                          <input 
                            type="number"
                            placeholder="المبلغ"
                            className="w-32 bg-white px-4 py-2 rounded-xl border border-gray-100 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500"
                            value={allowance.amount || 0}
                            onChange={(e) => handleAllowanceChange(index, 'amount', Number(e.target.value) || 0)}
                          />
                          <button 
                            type="button"
                            onClick={() => handleRemoveAllowance(index)}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <CloseIcon className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 pt-4">
                  <button 
                    type="submit"
                    className="flex-1 py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-none transition-all shadow-lg shadow-blue-200 dark:shadow-none"
                  >
                    {t('common.save')}
                  </button>
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-4 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-600 dark:text-gray-400 font-black rounded-none transition-all"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirm.show && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirm({ id: '', show: false })}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white dark:bg-slate-900 p-8 rounded-none shadow-2xl max-w-sm w-full text-center border border-gray-100 dark:border-slate-800"
            >
              <div className="w-20 h-20 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-none flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10" />
              </div>
              <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2">{language === 'ar' ? 'تأكيد الحذف' : 'Confirm Delete'}</h3>
              <p className="text-gray-500 dark:text-gray-400 font-medium mb-8">
                {deleteConfirm.id === 'bulk' 
                  ? (language === 'ar' ? `هل أنت متأكد من حذف ${selectedIds.length} موظف؟ لا يمكن التراجع عن هذا الإجراء.` : `Are you sure you want to delete ${selectedIds.length} employees? This cannot be undone.`)
                  : (language === 'ar' ? 'هل أنت متأكد من حذف هذا الموظف؟ لا يمكن التراجع عن هذا الإجراء.' : 'Are you sure you want to delete this employee? This cannot be undone.')}
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => deleteConfirm.id === 'bulk' ? handleBulkDelete() : handleDelete(deleteConfirm.id)}
                  className="flex-1 py-4 bg-red-600 hover:bg-red-700 text-white font-black rounded-none transition-all shadow-lg shadow-red-200 dark:shadow-none"
                >
                  {language === 'ar' ? 'نعم، احذف' : 'Yes, Delete'}
                </button>
                <button 
                  onClick={() => setDeleteConfirm({ id: '', show: false })}
                  className="flex-1 py-4 bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 text-gray-600 dark:text-gray-400 font-black rounded-none transition-all"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const X = (props: any) => <MoreVertical {...props} />;
