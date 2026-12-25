'use client';

import DashboardLayout from '@/components/layout/DashboardLayout';
import { ToastProvider } from '@/components/ui';
import { ADMIN_BREADCRUMB_LABELS, ADMIN_NAV_ITEMS } from '@/lib/navigation';

export default function AdminLayoutClient({ children }) {
  return (
    <ToastProvider>
      <DashboardLayout
        requiredRole="admin"
        portalTitle="Admin Portal"
        navItems={ADMIN_NAV_ITEMS}
        breadcrumbLabels={ADMIN_BREADCRUMB_LABELS}
        profileHref="/admin/profile"
        homeHref="/admin/dashboard"
      >
        {children}
      </DashboardLayout>
    </ToastProvider>
  );
}
