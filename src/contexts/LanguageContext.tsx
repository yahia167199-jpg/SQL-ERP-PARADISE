import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'ar' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// Basic translation dictionary
const translations: Record<Language, Record<string, string>> = {
  ar: {
    'nav.dashboard': 'لوحة التحكم',
    'nav.employees': 'الموظفين',
    'nav.payroll': 'مسير الرواتب',
    'nav.attendance': 'الحضور والانصراف',
    'nav.missions': 'المأموريات',
    'nav.adminStructure': 'الهيكل الإداري',
    'nav.orgChart': 'الهيكل التنظيمي',
    'nav.transactions': 'الحركات الشهرية',
    'nav.allowanceTypes': 'أنواع البدلات',
    'nav.settlements': 'تصفية البيانات',
    'nav.users': 'المستخدمين والصلاحيات',
    'nav.operations': 'إدارة العمليات',
    'nav.myTasks': 'مهامي الشخصية',
    'nav.systemAdmin': 'إدارة النظام',
    'nav.hr': 'الموارد البشرية',
    'nav.payrollModule': 'الرواتب',
    'nav.operationsModule': 'إدارة التشغيل',
    'nav.logout': 'تسجيل الخروج',
    'common.welcome': 'مرحباً بك في نظام Salarix',
    'common.search': 'بحث...',
    'common.add': 'إضافة',
    'common.save': 'حفظ',
    'common.cancel': 'إلغاء',
    'common.edit': 'تعديل',
    'common.delete': 'حذف',
    'common.actions': 'الإجراءات',
    'common.status': 'الحالة',
    'common.date': 'التاريخ',
    'common.name': 'الاسم',
    'common.success': 'نجاح',
    'common.error': 'خطأ',
    'common.loading': 'جاري التحميل...',
  },
  en: {
    'nav.dashboard': 'Dashboard',
    'nav.employees': 'Employees',
    'nav.payroll': 'Payroll',
    'nav.attendance': 'Attendance',
    'nav.missions': 'Missions',
    'nav.adminStructure': 'Admin Structure',
    'nav.orgChart': 'Org Chart',
    'nav.transactions': 'Monthly Transactions',
    'nav.allowanceTypes': 'Allowance Types',
    'nav.settlements': 'Settlements',
    'nav.users': 'Users & Permissions',
    'nav.operations': 'Operations',
    'nav.myTasks': 'My Tasks',
    'nav.systemAdmin': 'System Admin',
    'nav.hr': 'HR',
    'nav.payrollModule': 'Payroll',
    'nav.operationsModule': 'Operations',
    'nav.logout': 'Logout',
    'common.welcome': 'Welcome to Salarix',
    'common.search': 'Search...',
    'common.add': 'Add',
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.edit': 'Edit',
    'common.delete': 'Delete',
    'common.actions': 'Actions',
    'common.status': 'Status',
    'common.date': 'Date',
    'common.name': 'Name',
    'common.success': 'Success',
    'common.error': 'Error',
    'common.loading': 'Loading...',
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('language');
    return (saved as Language) || 'ar';
  });

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
