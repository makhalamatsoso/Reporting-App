import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { db, auth } from './firebase';

const ReportsContext = createContext();

function validateReport(report) {
  if (!report) {
    throw new Error('Report data is required.');
  }

  const requiredTextFields = [
    ['faculty', 'Faculty'],
    ['lecturerName', 'Lecturer name'],
    ['className', 'Class'],
    ['courseName', 'Course name'],
    ['courseCode', 'Course code'],
    ['date', 'Lecture date'],
    ['venue', 'Venue'],
    ['scheduledTime', 'Scheduled time'],
    ['topicTaught', 'Topic taught'],
    ['learningOutcomes', 'Learning outcomes'],
  ];

  requiredTextFields.forEach(([field, label]) => {
    if (!(report[field] || '').trim()) {
      throw new Error(`${label} is required.`);
    }
  });

  const week = Number(report.week);
  if (!Number.isInteger(week) || week <= 0) {
    throw new Error('Week number must be a whole number greater than zero.');
  }

  const studentsRegistered = Number(report.studentsRegistered);
  const studentsPresent = Number(report.studentsPresent);
  if (!Number.isInteger(studentsRegistered) || studentsRegistered <= 0) {
    throw new Error('Registered students must be a whole number greater than zero.');
  }
  if (!Number.isInteger(studentsPresent) || studentsPresent < 0) {
    throw new Error('Students present must be zero or more.');
  }
  if (studentsPresent > studentsRegistered) {
    throw new Error('Students present cannot exceed registered students.');
  }
}

export function useReports() {
  return useContext(ReportsContext);
}

export function ReportsProvider({ children }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeReports = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeReports) {
        unsubscribeReports();
        unsubscribeReports = null;
      }

      if (!currentUser) {
        setReports([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      const reportsQuery = query(
        collection(db, 'reports'),
        orderBy('timestamp', 'desc')
      );

      unsubscribeReports = onSnapshot(reportsQuery, (snapshot) => {
        const reportsData = [];
        snapshot.forEach((reportDoc) => {
          reportsData.push({ ...reportDoc.data(), id: reportDoc.id });
        });
        setReports(reportsData);
        setLoading(false);
      });
    });

    return () => {
      if (unsubscribeReports) {
        unsubscribeReports();
      }
      unsubscribeAuth();
    };
  }, []);

  const getReportsByFaculty = (faculty) => {
    return reports.filter(r => r.faculty === faculty);
  };

  const getReportsByClass = ({ faculty, className }) => {
    const normalizedClassName = (className || '').trim().toLowerCase();
    return reports.filter((report) => {
      const sameFaculty = !faculty || report.faculty === faculty;
      const reportClass = (report.className || report.programme || '').trim().toLowerCase();
      const sameClass = normalizedClassName ? reportClass === normalizedClassName : true;
      return sameFaculty && sameClass;
    });
  };

  const getReportsByLecturer = (lecturerId) => {
    return reports.filter((report) => report.lecturerId === lecturerId);
  };

  const saveReport = async (report, existingReportId = null) => {
    validateReport(report);
    const currentUser = auth.currentUser;
    const timestamp = new Date().toISOString();
    const payload = {
      ...report,
      lecturerId: currentUser?.uid || report.lecturerId || '',
      className: (report.className || report.programme || '').trim(),
      courseCode: (report.courseCode || '').trim().toUpperCase(),
      courseName: (report.courseName || '').trim(),
      faculty: (report.faculty || '').trim(),
      lecturerName: (report.lecturerName || '').trim(),
      learningOutcomes: (report.learningOutcomes || '').trim(),
      programme: (report.programme || report.className || '').trim(),
      recommendations: (report.recommendations || '').trim(),
      status: report.status || 'submitted',
      scheduledTime: (report.scheduledTime || '').trim(),
      timestamp: report.timestamp || timestamp,
      topicTaught: (report.topicTaught || '').trim(),
      updatedAt: timestamp,
      venue: (report.venue || '').trim(),
    };

    if (existingReportId) {
      await updateDoc(doc(db, 'reports', existingReportId), payload);
      return existingReportId;
    }

    const created = await addDoc(collection(db, 'reports'), {
      ...payload,
      createdAt: timestamp,
    });
    return created.id;
  };

  const addReport = async (report) => {
    return saveReport(report);
  };

  const submitFeedback = async (reportId, feedback) => {
    const reportRef = doc(db, 'reports', reportId);
    await updateDoc(reportRef, {
      feedback: (feedback || '').trim(),
      status: 'reviewed',
      feedbackDate: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const deleteReport = async (reportId) => {
    if (!(reportId || '').trim()) {
      throw new Error('Report ID is required.');
    }
    await deleteDoc(doc(db, 'reports', reportId));
  };

  const value = useMemo(() => ({
    reports,
    loading,
    getReportsByFaculty,
    getReportsByClass,
    getReportsByLecturer,
    saveReport,
    addReport,
    submitFeedback,
    deleteReport,
  }), [reports, loading]);

  return (
    <ReportsContext.Provider value={value}>
      {children}
    </ReportsContext.Provider>
  );
}
