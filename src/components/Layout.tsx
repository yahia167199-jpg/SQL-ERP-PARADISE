import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  LayoutDashboard, 
  Receipt, 
  History, 
  LogOut, 
  ChevronRight, 
  Menu, 
  X,
  Settings,
  ShieldCheck,
  FileText,
  Fingerprint,
  Link,
  Briefcase,
  Network,
  CheckCircle2,
  ChevronDown,
  Wallet,
  Sun,
  Moon,
  Globe
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { usePermissions } from '../hooks/usePermissions';
import { useTheme } from '../contexts/ThemeContext';
import { useLanguage } from '../contexts/LanguageContext';
import { auth, signOut } from '../firebase';
import { cn } from '../lib/utils';

// Pages
import { Dashboard } from './pages/Dashboard';
import { OperationsDashboard } from './pages/OperationsDashboard';
import { HRDashboard } from './pages/HRDashboard';
import { EmployeesList } from './pages/EmployeesList';
import { PayrollRuns } from './pages/PayrollRuns';
import { Transactions } from './pages/Transactions';
import { AllowanceTypes } from './pages/AllowanceTypes';
import { UsersManagement } from './pages/UsersManagement';
import { Settlements } from './pages/Settlements';
import { Attendance } from './pages/Attendance';
import { Missions } from './pages/Missions';
import { OrgChart } from './pages/OrgChart';
import { Operations } from './pages/Operations';
import { AdminStructure } from './pages/AdminStructure';
import { MyTasks } from './pages/MyTasks';

export const Layout: React.FC = () => {
  const { user, profile, isAdmin, isHR, isFinance } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const [activeModule, setActiveModule] = useState<'operations' | 'hr' | 'payroll' | 'admin'>('operations');
  const [activeTab, setActiveTab] = useState('dashboard_ops');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isModuleDropdownOpen, setIsModuleDropdownOpen] = useState(false);

  const { canView, isSuperAdmin } = usePermissions();

  const isRtl = language === 'ar';

  const modules = [
    { id: 'operations', label: t('nav.operationsModule'), icon: Briefcase, color: 'text-indigo-600', bg: 'bg-indigo-50 dark:bg-indigo-900/20', show: canView('dashboard_ops') || canView('my-tasks') || canView('operations') },
    { id: 'hr', label: t('nav.hr'), icon: Users, color: 'text-emerald-600', bg: 'bg-emerald-50 dark:bg-emerald-900/20', show: canView('dashboard_hr') || canView('employees') || canView('attendance') || canView('missions') || canView('adminStructure') },
    { id: 'payroll', label: t('nav.payrollModule'), icon: Wallet, color: 'text-blue-600', bg: 'bg-blue-50 dark:bg-blue-900/20', show: canView('dashboard_payroll') || canView('payroll') || canView('transactions') || canView('allowanceTypes') || canView('settlements') },
  ];

  if (isSuperAdmin || canView('users')) {
    modules.push({ id: 'admin', label: t('nav.systemAdmin'), icon: Settings, color: 'text-gray-600', bg: 'bg-gray-50 dark:bg-gray-800/40', show: true });
  }

  // Filter out completely hidden modules
  const visibleModules = modules.filter(m => m.show);

  useEffect(() => {
    const handleNavigate = (e: any) => {
      const { module, tab, entityId, type } = e.detail;
      setActiveModule(module);
      setActiveTab(tab);
      // We also need to tell the Operations/MyTasks component to select the specific project/task.
      // Easiest is to store it globally or use sessionStorage to pick it up on mount/render.
      if (entityId) {
        sessionStorage.setItem('target_entity_id', entityId);
        sessionStorage.setItem('target_entity_type', type);
      }
    };
    window.addEventListener('navigate_to_entity', handleNavigate);
    return () => window.removeEventListener('navigate_to_entity', handleNavigate);
  }, []);

  // Auto fallback to first available module if active is not visible
  useEffect(() => {
     if (visibleModules.length > 0 && !visibleModules.find(m => m.id === activeModule)) {
         setActiveModule(visibleModules[0].id as any);
     }
  }, [visibleModules, activeModule]);

  // Define tabs per module
  const moduleTabs = {
    operations: [
      { id: 'dashboard_ops', label: t('nav.dashboard'), icon: LayoutDashboard, show: canView('dashboard_ops') },
      { id: 'my-tasks', label: t('nav.myTasks'), icon: CheckCircle2, show: canView('my-tasks') },
      { id: 'operations', label: t('nav.operations'), icon: Network, show: canView('operations') },
    ],
    hr: [
      { id: 'dashboard_hr', label: t('nav.dashboard'), icon: LayoutDashboard, show: canView('dashboard_hr') },
      { id: 'admin-structure', label: t('nav.adminStructure'), icon: Network, show: canView('adminStructure') },
      { id: 'employees', label: t('nav.employees'), icon: Users, show: canView('employees') },
      { id: 'org-chart', label: t('nav.orgChart'), icon: Link, show: canView('orgChart') },
      { id: 'attendance', label: t('nav.attendance'), icon: Fingerprint, show: canView('attendance') },
      { id: 'missions', label: t('nav.missions'), icon: FileText, show: canView('missions') },
    ],
    payroll: [
      { id: 'dashboard_payroll', label: t('nav.dashboard'), icon: LayoutDashboard, show: canView('dashboard_payroll') },
      { id: 'allowance-types', label: t('nav.allowanceTypes'), icon: Settings, show: canView('allowanceTypes') },
      { id: 'transactions', label: t('nav.transactions'), icon: History, show: canView('transactions') },
      { id: 'payroll', label: t('nav.payroll'), icon: Receipt, show: canView('payroll') },
      { id: 'settlements', label: t('nav.settlements'), icon: ShieldCheck, show: canView('settlements') },
    ],
    admin: [
      { id: 'users', label: t('nav.users'), icon: ShieldCheck, show: canView('users') },
    ]
  };

  const handleLogout = () => signOut(auth);

  const renderPage = () => {
    switch (activeTab) {
      // Operations
      case 'dashboard_ops': return <OperationsDashboard />;
      case 'my-tasks': return <MyTasks />;
      case 'operations': return <Operations />;
      // HR
      case 'dashboard_hr': return <HRDashboard />;
      case 'admin-structure': return <AdminStructure />;
      case 'employees': return <EmployeesList />;
      case 'org-chart': return <OrgChart />;
      case 'attendance': return <Attendance />;
      case 'missions': return <Missions />;
      // Payroll
      case 'dashboard_payroll': return <Dashboard />; // The current dashboard acts as Payroll dashboard
      case 'allowance-types': return <AllowanceTypes />;
      case 'transactions': return <Transactions />;
      case 'payroll': return <PayrollRuns />;
      case 'settlements': return <Settlements />;
      // Admin
      case 'users': return <UsersManagement />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className={cn("min-h-screen bg-[#f8fafc] dark:bg-slate-950 flex transition-colors duration-300")} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed inset-y-0 z-50 bg-white dark:bg-slate-900 border-gray-100 dark:border-slate-800 transition-all duration-300 shadow-xl shadow-blue-900/5",
          isSidebarOpen ? "w-72" : "w-20",
          isRtl ? "right-0 border-l" : "left-0 border-r"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="h-24 flex items-center px-6 border-b border-gray-50 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-none flex items-center justify-center shadow-lg shadow-blue-200 dark:shadow-blue-900/20 shrink-0">
                <ShieldCheck className="w-6 h-6 text-white" />
              </div>
              {isSidebarOpen && (
                <span className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Salarix</span>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-8 space-y-6 overflow-y-auto">
            {/* Module Switcher */}
            {isSidebarOpen ? (
              <div className="relative">
                <button
                  onClick={() => setIsModuleDropdownOpen(!isModuleDropdownOpen)}
                  className="w-full flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-none hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("w-8 h-8 rounded-none flex items-center justify-center shrink-0", visibleModules.find(m => m.id === activeModule)?.bg || 'bg-gray-100 dark:bg-slate-800')}>
                      {visibleModules.find(m => m.id === activeModule)?.icon && React.createElement(visibleModules.find(m => m.id === activeModule)!.icon, { className: cn("w-5 h-5", visibleModules.find(m => m.id === activeModule)?.color) })}
                    </div>
                    <span className="font-black text-gray-900 dark:text-gray-100 text-sm">
                      {visibleModules.find(m => m.id === activeModule)?.label || (isRtl ? 'اختر النظام' : 'Select module')}
                    </span>
                  </div>
                  <ChevronDown className={cn("w-4 h-4 text-gray-400 transition-transform", isModuleDropdownOpen && "rotate-180")} />
                </button>

                <AnimatePresence>
                  {isModuleDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-none shadow-xl z-50 overflow-hidden p-2 space-y-1"
                    >
                      {visibleModules.map(mod => (
                        <button
                          key={mod.id}
                          onClick={() => {
                            setActiveModule(mod.id as any);
                            const visibleTabs = moduleTabs[mod.id as keyof typeof moduleTabs].filter(t => t.show);
                            if (visibleTabs.length > 0) setActiveTab(visibleTabs[0].id);
                            setIsModuleDropdownOpen(false);
                          }}
                          className={cn(
                            "w-full flex items-center gap-3 p-3 rounded-none transition-all text-right",
                            activeModule === mod.id ? mod.bg : "hover:bg-gray-50 dark:hover:bg-slate-800"
                          )}
                        >
                          <div className={cn("w-8 h-8 rounded-none flex items-center justify-center shrink-0", mod.bg)}>
                            <mod.icon className={cn("w-4 h-4", mod.color)} />
                          </div>
                          <span className={cn(
                            "font-bold text-sm",
                            activeModule === mod.id ? mod.color : "text-gray-600 dark:text-gray-400"
                          )}>{mod.label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
               <div className="flex flex-col gap-2 relative">
                 {visibleModules.map(mod => (
                    <button
                      key={mod.id}
                      onClick={() => {
                        setActiveModule(mod.id as any);
                        const visibleTabs = moduleTabs[mod.id as keyof typeof moduleTabs].filter(t => t.show);
                        if (visibleTabs.length > 0) setActiveTab(visibleTabs[0].id);
                      }}
                      className={cn(
                        "w-12 h-12 mx-auto rounded-none flex items-center justify-center shrink-0 transition-all",
                        activeModule === mod.id ? mod.bg : "hover:bg-gray-50 dark:hover:bg-slate-800"
                      )}
                      title={mod.label}
                    >
                      <mod.icon className={cn("w-6 h-6", activeModule === mod.id ? mod.color : "text-gray-400")} />
                    </button>
                 ))}
                 <div className="h-px bg-gray-100 dark:bg-slate-800 w-8 mx-auto my-2" />
               </div>
            )}

            {/* Current Module Tabs */}
            <div className="space-y-2">
              {isSidebarOpen && (
                 <div className="px-4 text-xs font-black text-gray-400 uppercase tracking-widest mb-4">
                   {isRtl ? 'قوائم النظام' : 'System Menus'}
                 </div>
              )}
              {moduleTabs[activeModule].filter(item => item.show).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "w-full flex items-center gap-4 p-4 rounded-none transition-all duration-200 group relative",
                    activeTab === item.id 
                      ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-bold" 
                      : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-gray-900 dark:hover:text-gray-100"
                  )}
                  title={!isSidebarOpen ? item.label : undefined}
                >
                  <item.icon className={cn(
                    "w-6 h-6 shrink-0 transition-transform duration-200",
                    activeTab === item.id ? "scale-110" : "group-hover:scale-110"
                  )} />
                  {isSidebarOpen && <span className="text-sm font-bold">{item.label}</span>}
                  {activeTab === item.id && isSidebarOpen && (
                    <motion.div 
                      layoutId="active-pill"
                      className={cn(
                        "absolute w-1.5 h-6 bg-blue-600 rounded-none",
                        isRtl ? "left-2" : "right-2"
                      )}
                    />
                  )}
                </button>
              ))}
            </div>
          </nav>

          {/* User Profile & Logout */}
          <div className="p-4 border-t border-gray-50 dark:border-slate-800">
            {isSidebarOpen && (
              <div className="mb-4 p-4 bg-gray-50 dark:bg-slate-800/40 rounded-none flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-none flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold">
                  {user?.displayName?.[0] || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{user?.displayName}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">{profile?.role || 'User'}</p>
                </div>
              </div>
            )}
            <button
              onClick={handleLogout}
              className={cn(
                "w-full flex items-center gap-4 p-4 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-none transition-colors font-bold",
                !isSidebarOpen && "justify-center"
              )}
            >
              <LogOut className="w-6 h-6 shrink-0" />
              {isSidebarOpen && <span>{t('nav.logout')}</span>}
            </button>
          </div>
        </div>

        {/* Toggle Button */}
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={cn(
            "absolute top-10 w-8 h-8 bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-none flex items-center justify-center shadow-md hover:bg-gray-50 dark:hover:bg-slate-800 transition-colors z-[60]",
            isRtl ? "-left-4" : "-right-4"
          )}
        >
          <ChevronRight className={cn("w-4 h-4 text-gray-400 transition-transform", isSidebarOpen ? (isRtl ? "rotate-0" : "rotate-180") : (isRtl ? "rotate-180" : "rotate-0"))} />
        </button>
      </aside>

      {/* Main Content */}
      <main className={cn(
        "flex-1 transition-all duration-300 min-h-screen",
        isSidebarOpen ? (isRtl ? "mr-72" : "ml-72") : (isRtl ? "mr-20" : "ml-20")
      )}>
        <header className="h-24 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-8 flex items-center justify-between border-b border-gray-100 dark:border-slate-800">
          <h2 className="text-2xl font-black text-gray-900 dark:text-white">
            {moduleTabs[activeModule].find(i => i.id === activeTab)?.label}
          </h2>
          <div className="flex items-center gap-6">
            {/* Theme & Language Toggles */}
            <div className="flex items-center gap-2 p-1 bg-gray-100 dark:bg-slate-800 rounded-none">
              <button
                onClick={toggleTheme}
                className="w-10 h-10 flex items-center justify-center rounded-none text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors"
                title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
              >
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              <div className="w-px h-6 bg-gray-200 dark:bg-slate-700" />
              <button
                onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-none text-sm font-black text-gray-700 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700 transition-all shadow-sm"
              >
                <Globe className="w-4 h-4" />
                <span>{language === 'ar' ? 'EN' : 'AR'}</span>
              </button>
            </div>

            <div className="hidden md:flex flex-col items-end">
              <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                {new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </span>
              <span className="text-xs text-gray-400 font-medium">{t('common.welcome')}</span>
            </div>
          </div>
        </header>

        <div className="p-8 max-w-7xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};
