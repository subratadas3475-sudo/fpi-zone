'use client';

import { useEffect, useState } from 'react';
import { fetchApi } from '@/lib/api';

export default function ApiStatusBadge() {
  const [state, setState] = useState({
    status: 'checking',
    dbStatus: null,
  });

  useEffect(() => {
    let active = true;

    async function checkHealth() {
      try {
        const data = await fetchApi('/health', { cache: 'no-store' });
        if (!active) return;

        setState({
          status: data?.status === 'ok' ? 'online' : 'degraded',
          dbStatus: data?.database?.status || 'unknown',
        });
      } catch {
        if (!active) return;
        setState({ status: 'offline', dbStatus: null });
      }
    }

    checkHealth();
    return () => {
      active = false;
    };
  }, []);

  if (state.status === 'checking') {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
        <span className="h-2 w-2 animate-pulse rounded-full bg-slate-400" />
        Checking API status...
      </span>
    );
  }

  if (state.status === 'online') {
    const dbConnected = state.dbStatus === 'connected';
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800 shadow-xs">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        API Online · DB: {dbConnected ? 'Connected' : state.dbStatus}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-medium text-amber-800 shadow-xs">
      <span className="h-2 w-2 rounded-full bg-amber-500" />
      API Offline (start backend on port 5000)
    </span>
  );
}
