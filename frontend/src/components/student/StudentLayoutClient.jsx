'use client';

import DashboardLayout from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui';
import {
  STUDENT_BREADCRUMB_LABELS,
  STUDENT_NAV_ITEMS,
} from '@/lib/navigation';

export default function StudentLayoutClient({ children }) {
  return (
    <ToastProvider>
      <DashboardLayout
        requiredRole="student"
        portalTitle="Student Portal"
        navItems={STUDENT_NAV_ITEMS}
        breadcrumbLabels={STUDENT_BREADCRUMB_LABELS}
        profileHref="/student/profile"
        homeHref="/student/dashboard"
      >
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
