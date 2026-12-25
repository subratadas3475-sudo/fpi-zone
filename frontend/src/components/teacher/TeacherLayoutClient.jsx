'use client';

import DashboardLayout from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui';
import {
  TEACHER_BREADCRUMB_LABELS,
  TEACHER_NAV_ITEMS,
} from '@/lib/navigation';

export default function TeacherLayoutClient({ children }) {
  return (
    <ToastProvider>
      <DashboardLayout
        requiredRole="teacher"
        portalTitle="Teacher Portal"
        navItems={TEACHER_NAV_ITEMS}
        breadcrumbLabels={TEACHER_BREADCRUMB_LABELS}
        profileHref="/teacher/profile"
        homeHref="/teacher/dashboard"
      >
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
