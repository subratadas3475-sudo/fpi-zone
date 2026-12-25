'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchApi } from '@/lib/api';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DataTable,
  useToast,
} from '@/components/ui';

export default function SubjectAssignmentsManager() {
  const toast = useToast();

  const [departments, setDepartments] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dependent dropdown state for quick assignment form
  const [departmentId, setDepartmentId] = useState('');
  const [semesterId, setSemesterId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [showAllTeachers, setShowAllTeachers] = useState(false);
  const [assigning, setAssigning] = useState(false);

  // Unassign confirmation
  const [unassignTarget, setUnassignTarget] = useState(null);
  const [unassigning, setUnassigning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [optionsData, subjectsData, teachersData] = await Promise.all([
        fetchApi('/admin/options', { cache: 'no-store' }),
        fetchApi('/admin/subjects?limit=100', { cache: 'no-store' }),
        fetchApi('/admin/teachers?limit=100&status=active', {
          cache: 'no-store',
        }),
      ]);
      setDepartments(optionsData?.departments || []);
      setSemesters(optionsData?.semesters || []);
      setSubjects(subjectsData?.subjects || []);
      setTeachers(teachersData?.teachers || []);
    } catch (err) {
      toast.error(err?.message || 'Failed to load assignment data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Dependent subjects: filtered by selected department & semester
  const dependentSubjects = useMemo(() => {
    if (!departmentId || !semesterId) return [];
    return subjects.filter(
      (subj) =>
        subj.status === 'active' &&
        String(subj.departmentId) === String(departmentId) &&
        String(subj.semesterId) === String(semesterId)
    );
  }, [subjects, departmentId, semesterId]);

  // Dependent teachers: filtered by selected department unless toggled
  const dependentTeachers = useMemo(() => {
    if (!departmentId || showAllTeachers) return teachers;
    return teachers.filter(
      (t) => String(t.departmentId) === String(departmentId)
    );
  }, [teachers, departmentId, showAllTeachers]);

  // Flat list of current assignments filtered by chosen dept/sem
  const assignmentRows = useMemo(() => {
    const rows = [];
    for (const subj of subjects) {
      if (departmentId && String(subj.departmentId) !== String(departmentId)) {
        continue;
      }
      if (semesterId && String(subj.semesterId) !== String(semesterId)) {
        continue;
      }
      for (const teacher of subj.assignedTeachers || []) {
        rows.push({
          key: `${subj._id}-${teacher._id}`,
          subjectId: subj._id,
          subjectCode: subj.code,
          subjectName: subj.name,
          subjectType: subj.subjectType,
          departmentCode: subj.department?.code || '—',
          semesterName: subj.semester?.name || '—',
          teacherId: teacher._id,
          teacherCode: teacher.teacherId,
          teacherName: teacher.name,
          designation: teacher.designation,
        });
      }
    }
    return rows;
  }, [subjects, departmentId, semesterId]);

  async function handleAssign(event) {
    event.preventDefault();
    if (!departmentId || !semesterId || !subjectId || !teacherId) {
      toast.error('Please select department, semester, subject, and teacher.');
      return;
    }

    setAssigning(true);
    try {
      const res = await fetchApi('/admin/subject-assignments', {
        method: 'POST',
        body: JSON.stringify({ subjectId, teacherId }),
      });
      toast.success(res?.message || 'Teacher assigned successfully.');
      setTeacherId('');
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Failed to assign teacher.');
    } finally {
      setAssigning(false);
    }
  }

  async function handleConfirmUnassign() {
    if (!unassignTarget) return;
    setUnassigning(true);
    try {
      const res = await fetchApi('/admin/subject-assignments', {
        method: 'DELETE',
        body: JSON.stringify({
          subjectId: unassignTarget.subjectId,
          teacherId: unassignTarget.teacherId,
        }),
      });
      toast.success(res?.message || 'Teacher unassigned successfully.');
      setUnassignTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Failed to unassign teacher.');
    } finally {
      setUnassigning(false);
    }
  }

  const columns = [
    {
      key: 'subject',
      label: 'Subject',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.subjectName}</p>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <span>{row.subjectCode}</span>
            <Badge>{row.subjectType || 'both'}</Badge>
          </div>
        </div>
      ),
    },
    {
      key: 'batch',
      label: 'Department / Semester',
      render: (row) => (
        <span className="text-xs font-medium text-slate-700">
          {row.departmentCode} · {row.semesterName}
        </span>
      ),
    },
    {
      key: 'teacher',
      label: 'Assigned Teacher',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.teacherName}</p>
          <p className="text-xs text-slate-500">
            {row.designation} · {row.teacherCode}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      className: 'text-right',
      render: (row) => (
        <Button
          variant="danger"
          size="sm"
          onClick={() => setUnassignTarget(row)}
        >
          Unassign
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Teacher Subject Assignment
          </h1>
          <Badge tone="navy">{assignmentRows.length} assignments</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Select a department, semester, subject, and teacher using dependent
          dropdowns to assign faculty to subjects.
        </p>
      </div>

      {/* Dependent Assignment Form */}
      <Card>
        <CardHeader
          title="Assign Teacher to Subject"
          subtitle="Changing department resets semester, subject, and teacher selections."
        />
        <CardBody>
          <form onSubmit={handleAssign} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  1. Department *
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setSemesterId('');
                    setSubjectId('');
                    setTeacherId('');
                  }}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20"
                >
                  <option value="">Select department</option>
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.code} — {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  2. Semester *
                </label>
                <select
                  value={semesterId}
                  disabled={!departmentId}
                  onChange={(e) => {
                    setSemesterId(e.target.value);
                    setSubjectId('');
                  }}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {departmentId ? 'Select semester' : 'Select dept first'}
                  </option>
                  {semesters.map((sem) => (
                    <option key={sem._id} value={sem._id}>
                      {sem.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  3. Subject *
                </label>
                <select
                  value={subjectId}
                  disabled={!departmentId || !semesterId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {!semesterId
                      ? 'Select semester first'
                      : dependentSubjects.length === 0
                        ? 'No subjects in this batch'
                        : 'Select subject'}
                  </option>
                  {dependentSubjects.map((subj) => (
                    <option key={subj._id} value={subj._id}>
                      {subj.code} — {subj.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">
                    4. Teacher *
                  </label>
                  {departmentId && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAllTeachers((prev) => !prev);
                        setTeacherId('');
                      }}
                      className="text-[11px] font-medium text-admin-secondary hover:underline"
                    >
                      {showAllTeachers ? 'Dept only' : 'All depts'}
                    </button>
                  )}
                </div>
                <select
                  value={teacherId}
                  disabled={!departmentId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-admin focus:ring-2 focus:ring-admin/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {!departmentId
                      ? 'Select dept first'
                      : dependentTeachers.length === 0
                        ? 'No active teachers found'
                        : 'Select teacher'}
                  </option>
                  {dependentTeachers.map((teacher) => (
                    <option key={teacher._id} value={teacher._id}>
                      {teacher.name} ({teacher.teacherId})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {(departmentId || semesterId || subjectId || teacherId) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDepartmentId('');
                    setSemesterId('');
                    setSubjectId('');
                    setTeacherId('');
                  }}
                >
                  Clear Filters
                </Button>
              )}
              <Button
                type="submit"
                loading={assigning}
                disabled={!subjectId || !teacherId}
              >
                Assign Teacher
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Current Assignments Table */}
      <Card>
        <CardHeader
          title="Current Assignments"
          subtitle="Filtered automatically by the department and semester selected above."
        />
        <DataTable
          columns={columns}
          rows={assignmentRows}
          rowKey={(row) => row.key}
          loading={loading}
          emptyTitle="No teacher-subject assignments yet"
          emptyDescription="Choose a department, semester, subject, and teacher above to create an assignment."
        />
      </Card>

      <ConfirmDialog
        open={Boolean(unassignTarget)}
        onClose={() => setUnassignTarget(null)}
        onConfirm={handleConfirmUnassign}
        loading={unassigning}
        variant="danger"
        title="Unassign Teacher"
        confirmLabel="Unassign"
        message={
          unassignTarget
            ? `Remove ${unassignTarget.teacherName} from ${unassignTarget.subjectCode} — ${unassignTarget.subjectName}?`
            : ''
        }
      />
    </div>
  );
}
