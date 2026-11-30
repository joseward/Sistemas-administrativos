'use client';

import React from 'react';
import { DAYS_OF_WEEK, getGroupById as getMockGroupById } from '@/lib/mockData';

export function PrintTeachers({
  assignments,
  teachers,
  subjects,
  groups = [],
  isCapturing,
}: {
  assignments: any[];
  teachers: any[];
  subjects: any[];
  groups?: any[];
  isCapturing?: boolean;
}) {
  const activeTeacherIds = Array.from(
    new Set(assignments.filter(a => !a.isAvailable && a.teacherId).map(a => a.teacherId))
  );

  const resolveGroup = (groupId: string, sampleAssignment?: any) => {
    return (
      groups.find((g: any) => g.id === groupId) ||
      sampleAssignment?.group ||
      getMockGroupById(groupId)
    );
  };

  return (
    <div
      id="print-container-teachers"
      className={`text-black bg-white ${
        isCapturing
          ? 'block absolute top-0 left-[-9999px] w-[800px] z-50 opacity-100'
          : 'hidden print:block w-full'
      }`}
    >
      {activeTeacherIds.map(teacherId => {
        const teacher = teachers.find(t => t.id === teacherId);
        if (!teacher) return null;

        const teacherAssignments = assignments.filter(
          a => a.teacherId === teacherId && !a.isAvailable
        );
        if (teacherAssignments.length === 0) return null;

        const byDay: Record<number, any[]> = {};
        teacherAssignments.forEach(a => {
          const day = a.scheduleDay >= 0 ? a.scheduleDay : 0;
          if (!byDay[day]) byDay[day] = [];
          byDay[day].push(a);
        });

        return (
          <div
            key={teacherId}
            className="max-w-[700px] mx-auto page-break-after-always flex flex-col pt-8 bg-white p-6"
          >
            <div className="text-center mb-6 border-b-2 border-black pb-4">
              <h1 className="text-2xl font-black uppercase mb-1">
                HORARIO DEL DOCENTE
              </h1>
              <h2 className="text-xl font-bold uppercase">
                {teacher.firstName} {teacher.lastName}
              </h2>
            </div>

            {Object.keys(byDay)
              .sort()
              .map(dayStr => {
                const dayNum = parseInt(dayStr);
                const dayAssignments = byDay[dayNum].sort((a, b) =>
                  (a.startTime || '').localeCompare(b.startTime || '')
                );

                return (
                  <div key={dayNum} className="mb-8">
                    <table className="w-full border-collapse text-sm mb-4">
                      <thead>
                        <tr>
                          <th
                            colSpan={4}
                            className="border border-black p-2 bg-[#C5B4E3] text-center text-base uppercase"
                          >
                            {DAYS_OF_WEEK[dayNum]}
                          </th>
                        </tr>
                        <tr>
                          <th className="border border-black p-2 bg-gray-100 uppercase text-center w-[40%]">
                            Asignatura
                          </th>
                          <th className="border border-black p-2 bg-gray-100 uppercase text-center w-[25%]">
                            Grupo
                          </th>
                          <th className="border border-black p-2 bg-gray-100 uppercase text-center w-[20%]">
                            Horario
                          </th>
                          <th className="border border-black p-2 bg-gray-100 uppercase text-center w-[15%]">
                            Aula
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {dayAssignments.map((a, index) => {
                          const subject =
                            subjects.find((s: any) => s.id === a.subjectId) ||
                            a.subject;
                          const group = resolveGroup(a.groupId, a);
                          return (
                            <tr key={index}>
                              <td className="border border-black p-2">
                                {subject?.name || 'Asignatura'}
                              </td>
                              <td className="border border-black p-2 text-center">
                                {group ? group.name : '---'}
                              </td>
                              <td className="border border-black p-2 text-center">
                                {a.startTime} - {a.endTime}
                              </td>
                              <td className="border border-black p-2 text-center font-bold">
                                {a.classroom || '---'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            <div className="mt-auto mb-8 text-center text-xs text-gray-500">
              Generado automáticamente por el Sistema Administrativo Escolar — Universidad Aztlán
            </div>
          </div>
        );
      })}
    </div>
  );
}
