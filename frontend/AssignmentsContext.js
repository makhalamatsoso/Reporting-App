import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';

const AssignmentsContext = createContext();

const normalizeName = (value) => (value || '').trim().toLowerCase();

function validateAssignment(assignment) {
  if (!assignment) {
    throw new Error('Assignment data is required.');
  }
  if ((assignment.facultyKey || '').trim() !== 'FICT') {
    throw new Error('Assignments must belong to FICT.');
  }
  if (!(assignment.programmeName || '').trim()) {
    throw new Error('Programme name is required.');
  }
  if (!(assignment.courseName || '').trim()) {
    throw new Error('Course name is required.');
  }
  if (!(assignment.courseCode || '').trim()) {
    throw new Error('Course code is required.');
  }
  const registeredStudents = Number(assignment.registeredStudents || 0);
  if (!Number.isInteger(registeredStudents) || registeredStudents <= 0) {
    throw new Error('Registered students must be a whole number greater than zero.');
  }
  if (!(assignment.lecturerId || '').trim()) {
    throw new Error('Lecturer ID is required.');
  }
  if (!(assignment.lecturerName || '').trim()) {
    throw new Error('Lecturer name is required.');
  }
}

export function useAssignments() {
  return useContext(AssignmentsContext);
}

export function AssignmentsProvider({ children }) {
  const [assignments, setAssignments] = useState([]);
  const [lecturers, setLecturers] = useState([]);
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [loadingLecturers, setLoadingLecturers] = useState(true);

  useEffect(() => {
    let unsubscribeAssignments = null;
    let unsubscribeLecturers = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeAssignments) {
        unsubscribeAssignments();
        unsubscribeAssignments = null;
      }
      if (unsubscribeLecturers) {
        unsubscribeLecturers();
        unsubscribeLecturers = null;
      }

      if (!currentUser) {
        setAssignments([]);
        setLecturers([]);
        setLoadingAssignments(false);
        setLoadingLecturers(false);
        return;
      }

      setLoadingAssignments(true);
      setLoadingLecturers(true);

      unsubscribeAssignments = onSnapshot(collection(db, 'moduleAssignments'), (snapshot) => {
        const nextAssignments = [];
        snapshot.forEach((assignmentDoc) => {
          nextAssignments.push({ id: assignmentDoc.id, ...assignmentDoc.data() });
        });
        nextAssignments.sort((left, right) => {
          const leftDate = left.updatedAt || left.createdAt || '';
          const rightDate = right.updatedAt || right.createdAt || '';
          return rightDate.localeCompare(leftDate);
        });
        setAssignments(nextAssignments);
        setLoadingAssignments(false);
      });

      const lecturersQuery = query(collection(db, 'users'), where('role', '==', 'lecturer'));
      unsubscribeLecturers = onSnapshot(lecturersQuery, (snapshot) => {
        const nextLecturers = [];
        snapshot.forEach((lecturerDoc) => {
          nextLecturers.push({ id: lecturerDoc.id, ...lecturerDoc.data() });
        });
        nextLecturers.sort((left, right) => (left.name || '').localeCompare(right.name || ''));
        setLecturers(nextLecturers);
        setLoadingLecturers(false);
      });
    });

    return () => {
      if (unsubscribeAssignments) {
        unsubscribeAssignments();
      }
      if (unsubscribeLecturers) {
        unsubscribeLecturers();
      }
      unsubscribeAuth();
    };
  }, []);

  const getAssignmentsByFaculty = (facultyKey) => {
    return assignments.filter((assignment) => assignment.facultyKey === facultyKey);
  };

  const getAssignmentsForClass = ({ facultyKey, className }) => {
    const normalizedClassName = normalizeName(className);
    return assignments.filter((assignment) => {
      const sameFaculty = !facultyKey || assignment.facultyKey === facultyKey;
      const sameClass = normalizedClassName
        ? normalizeName(assignment.programmeName || assignment.className) === normalizedClassName
        : true;
      return sameFaculty && sameClass;
    });
  };

  const getAssignmentsForLecturer = ({ lecturerId, lecturerName }) => {
    const normalizedLecturerName = normalizeName(lecturerName);
    return assignments.filter((assignment) => {
      if (lecturerId && assignment.lecturerId === lecturerId) {
        return true;
      }
      return normalizedLecturerName && normalizeName(assignment.lecturerName) === normalizedLecturerName;
    });
  };

  const saveAssignment = async (assignment, existingAssignmentId = null) => {
    validateAssignment(assignment);
    const duplicate = assignments.find((entry) => (
      entry.id !== existingAssignmentId
      && entry.facultyKey === assignment.facultyKey
      && normalizeName(entry.programmeName) === normalizeName(assignment.programmeName)
      && normalizeName(entry.courseCode) === normalizeName(assignment.courseCode)
    ));

    if (duplicate) {
      throw new Error('This course code is already assigned for the selected programme.');
    }

    const currentUser = auth.currentUser;
    const timestamp = new Date().toISOString();
    const payload = {
      ...assignment,
      courseCode: (assignment.courseCode || '').trim().toUpperCase(),
      courseName: (assignment.courseName || '').trim(),
      facultyName: (assignment.facultyName || '').trim(),
      lecturerEmail: (assignment.lecturerEmail || '').trim(),
      lecturerName: (assignment.lecturerName || '').trim(),
      programmeName: (assignment.programmeName || '').trim(),
      updatedAt: timestamp,
      assignedById: currentUser?.uid || '',
      assignedByEmail: currentUser?.email || '',
    };

    if (existingAssignmentId) {
      const assignmentRef = doc(db, 'moduleAssignments', existingAssignmentId);
      await updateDoc(assignmentRef, payload);
      return existingAssignmentId;
    }

    const created = await addDoc(collection(db, 'moduleAssignments'), {
      ...payload,
      createdAt: timestamp,
    });
    return created.id;
  };

  const deleteAssignment = async (assignmentId) => {
    if (!assignmentId) {
      throw new Error('Assignment ID is required.');
    }
    await deleteDoc(doc(db, 'moduleAssignments', assignmentId));
  };

  const value = useMemo(() => ({
    assignments,
    lecturers,
    loading: loadingAssignments || loadingLecturers,
    getAssignmentsByFaculty,
    getAssignmentsForClass,
    getAssignmentsForLecturer,
    saveAssignment,
    deleteAssignment,
  }), [assignments, lecturers, loadingAssignments, loadingLecturers]);

  return (
    <AssignmentsContext.Provider value={value}>
      {children}
    </AssignmentsContext.Provider>
  );
}
