'use client';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

type CurriculumContextType = {
  academicLevels: any[];
  careers: any[];
  subjects: any[];
  groups: any[];
  templates: any[];
  academicYears: any[];
  bimestres: any[];
  cuatrimestres: any[];
  classrooms: any[];
  refreshData: () => void;
  refreshTick: number;
};

const CurriculumContext = createContext<CurriculumContextType>({
  academicLevels: [],
  careers: [],
  subjects: [],
  groups: [],
  templates: [],
  academicYears: [],
  bimestres: [],
  cuatrimestres: [],
  classrooms: [],
  refreshData: () => {},
  refreshTick: 0,
});

export const CurriculumProvider = ({ children }: { children: React.ReactNode }) => {
  const [academicLevels, setAcademicLevels] = useState<any[]>([]);
  const [careers, setCareers] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [bimestres, setBimestres] = useState<any[]>([]);
  const [cuatrimestres, setCuatrimestres] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  const refreshData = useCallback(() => setRefreshTick(t => t + 1), []);

  useEffect(() => {
    const ts = Date.now();
    const opts: RequestInit = { cache: 'no-store' };
    Promise.all([
      fetch(`/api/academic-levels?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/careers?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/subjects?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/groups?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/templates?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/academic-years?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/bimestres?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/cuatrimestres?t=${ts}`, opts).then(res => res.json()),
      fetch(`/api/classrooms?t=${ts}`, opts).then(res => res.json()),
    ])
      .then(([alData, cData, sData, gData, tData, yData, bData, cuData, clData]) => {
        setAcademicLevels(Array.isArray(alData) ? alData : []);
        setCareers(Array.isArray(cData) ? cData : []);
        setSubjects(Array.isArray(sData) ? sData : []);
        setGroups(Array.isArray(gData) ? gData : []);
        setTemplates(Array.isArray(tData) ? tData : tData?.data || []);
        setAcademicYears(Array.isArray(yData) ? yData : []);
        setBimestres(Array.isArray(bData) ? bData : []);
        setCuatrimestres(Array.isArray(cuData) ? cuData : []);
        const sortedRooms = Array.isArray(clData)
          ? [...clData].sort((a, b) =>
              String(a?.name || '').localeCompare(String(b?.name || ''), 'es', {
                numeric: true,
                sensitivity: 'base',
              })
            )
          : [];
        setClassrooms(sortedRooms);
      })
      .catch(console.error);
  }, [refreshTick]);

  // Mantener sincronizados los catálogos si otro componente o pestaña los modifica
  useEffect(() => {
    const onCatalogUpdated = () => refreshData();
    const onFocus = () => refreshData();
    window.addEventListener('catalog-updated', onCatalogUpdated);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('catalog-updated', onCatalogUpdated);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshData]);

  return (
    <CurriculumContext.Provider
      value={{
        academicLevels,
        careers,
        subjects,
        groups,
        templates,
        academicYears,
        bimestres,
        cuatrimestres,
        classrooms,
        refreshData,
        refreshTick,
      }}
    >
      {children}
    </CurriculumContext.Provider>
  );
};

export const useCurriculum = () => useContext(CurriculumContext);
