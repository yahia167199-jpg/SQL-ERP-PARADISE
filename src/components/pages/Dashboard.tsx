import React, { useState, useEffect } from 'react';
import { 
  Users, 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  ArrowUpRight, 
  ArrowDownRight,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { db, collection, query, where, OperationType, handleFirestoreError } from '../../firebase';
import { useData } from '../../contexts/DataContext';
import { Employee, PayrollRun, Transaction } from '../../types';
import { formatCurrency, cn } from '../../lib/utils';
import { useMemo } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useTheme } from '../../contexts/ThemeContext';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';

export const Dashboard: React.FC = () => {
  const { employees, payrollRuns, transactions } = useData();
  const { language } = useLanguage();
  const { theme } = useTheme();

  const totalEmployees = employees.length;
  const activeEmployees = employees.filter(e => e.status === 'Active').length;
  const lastRun = useMemo(() => [...payrollRuns].sort((a, b) => b.month.localeCompare(a.month))[0], [payrollRuns]);
  const totalPayroll = lastRun?.totalNet || 0;

  const stats = useMemo(() => [
    { label: language === 'ar' ? 'إجمالي الموظفين' : 'Total Employees', value: totalEmployees, icon: Users, color: 'blue', trend: '+2%' },
    { label: language === 'ar' ? 'الموظفين النشطين' : 'Active Employees', value: activeEmployees, icon: ShieldCheck, color: 'green', trend: language === 'ar' ? 'مستقر' : 'Stable' },
    { label: language === 'ar' ? 'إجمالي رواتب الشهر' : 'Total Payroll', value: formatCurrency(totalPayroll), icon: Wallet, color: 'indigo', trend: '+1.5%' },
    { label: language === 'ar' ? 'حركات الشهر' : 'Monthly Transactions', value: transactions.length, icon: Clock, color: 'orange', trend: language === 'ar' ? 'جديد' : 'New' },
  ], [totalEmployees, activeEmployees, totalPayroll, transactions.length, language]);

  const chartData = useMemo(() => payrollRuns.slice(-6).map(run => ({
    name: run.month,
    amount: run.totalNet
  })), [payrollRuns]);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-6 rounded-none border border-gray-100 dark:border-slate-800 shadow-none transition-colors">
        <div className="w-16 h-16 bg-blue-600 rounded-none flex items-center justify-center shadow-lg shadow-blue-200 dark:shadow-blue-900/20">
          <Wallet className="w-8 h-8 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white">
            {language === 'ar' ? 'لوحة تحكم الرواتب' : 'Payroll Dashboard'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium">
            {language === 'ar' ? 'نظرة عامة على الرواتب والحركات المالية' : 'Overview of payroll and transactions'}
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-none shadow-none border border-gray-100 dark:border-slate-800 hover:border-blue-500 transition-all group">
            <div className="flex items-start justify-between mb-4">
              <div className={cn(
                "w-12 h-12 rounded-none flex items-center justify-center transition-colors",
                stat.color === 'blue' ? "bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 group-hover:bg-blue-600 group-hover:text-white" :
                stat.color === 'green' ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white" :
                stat.color === 'indigo' ? "bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white" :
                "bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 group-hover:bg-orange-600 group-hover:text-white"
              )}>
                <stat.icon className="w-6 h-6" />
              </div>
              <span className="text-xs font-bold px-2 py-1 bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-gray-400 rounded-none">{stat.trend}</span>
            </div>
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400 mb-1">{stat.label}</p>
            <h3 className="text-2xl font-black text-gray-900 dark:text-white">{stat.value}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-8 rounded-none shadow-none border border-gray-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-black text-gray-900 dark:text-white">
                {language === 'ar' ? 'تحليل الرواتب' : 'Payroll Analysis'}
              </h3>
              <p className="text-sm text-gray-400 font-medium">
                {language === 'ar' ? 'آخر 6 أشهر' : 'Last 6 Months'}
              </p>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#f1f5f9'} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 600}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 600}} tickFormatter={(v) => `${v/1000}k`} />
                <Tooltip 
                  contentStyle={{ borderRadius: '0px', border: '1px solid #e2e8f0', backgroundColor: theme === 'dark' ? '#0f172a' : '#fff', boxShadow: 'none' }}
                  itemStyle={{ fontWeight: 800 }}
                  formatter={(v: number) => formatCurrency(v)}
                />
                <Area type="monotone" dataKey="amount" stroke="#2563eb" strokeWidth={4} fillOpacity={1} fill="url(#colorAmount)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-none shadow-none border border-gray-100 dark:border-slate-800">
          <h3 className="text-xl font-black text-gray-900 dark:text-white mb-6">
            {language === 'ar' ? 'آخر الحركات' : 'Recent Transactions'}
          </h3>
          <div className="space-y-6">
            {transactions.slice(0, 5).map((t) => (
              <div key={t.id} className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-none flex items-center justify-center shrink-0 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400">
                  <Wallet className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{employees.find(e => e.id === t.employeeId)?.name || (language === 'ar' ? 'موظف' : 'Employee')}</p>
                  <p className="text-xs text-gray-400 font-medium">
                    {language === 'ar' ? 'صافي الراتب' : 'Net Salary'} - {t.month}
                  </p>
                </div>
                <span className="text-sm font-black text-blue-600 dark:text-blue-400">
                  {formatCurrency(t.netSalary)}
                </span>
              </div>
            ))}
            {transactions.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-400 font-medium">
                  {language === 'ar' ? 'لا توجد حركات مؤخراً' : 'No recent transactions'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
