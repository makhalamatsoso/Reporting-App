import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

const RatingsContext = createContext();

const normalize = (value) => (value || '').trim().toLowerCase();

function validateRating(rating) {
  if (!rating) {
    throw new Error('Rating data is required.');
  }
  if (!(rating.studentId || '').trim()) {
    throw new Error('Student ID is required.');
  }
  if (!(rating.moduleId || '').trim()) {
    throw new Error('Module ID is required.');
  }
  if (!(rating.courseName || '').trim()) {
    throw new Error('Course name is required.');
  }
  if (!(rating.courseCode || '').trim()) {
    throw new Error('Course code is required.');
  }
  if (!(rating.lecturerId || '').trim()) {
    throw new Error('Lecturer ID is required.');
  }

  const score = Number(rating.rating);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error('Rating score must be a whole number between 1 and 5.');
  }

  if ((rating.comment || '').trim().length > 500) {
    throw new Error('Comments must be 500 characters or fewer.');
  }
}

export function useRatings() {
  return useContext(RatingsContext);
}

export function RatingsProvider({ children }) {
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeRatings = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeRatings) {
        unsubscribeRatings();
        unsubscribeRatings = null;
      }

      if (!currentUser) {
        setRatings([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      unsubscribeRatings = onSnapshot(collection(db, 'ratings'), (snapshot) => {
        const nextRatings = [];
        snapshot.forEach((ratingDoc) => {
          nextRatings.push({ id: ratingDoc.id, ...ratingDoc.data() });
        });
        nextRatings.sort((left, right) => {
          const leftDate = left.updatedAt || left.submittedAt || '';
          const rightDate = right.updatedAt || right.submittedAt || '';
          return rightDate.localeCompare(leftDate);
        });
        setRatings(nextRatings);
        setLoading(false);
      });
    });

    return () => {
      if (unsubscribeRatings) {
        unsubscribeRatings();
      }
      unsubscribeAuth();
    };
  }, []);

  const getRatingsForStudent = (studentId) => {
    return ratings.filter((rating) => rating.studentId === studentId);
  };

  const getRatingsForLecturer = ({ lecturerId, lecturerName }) => {
    const normalizedLecturerName = normalize(lecturerName);
    return ratings.filter((rating) => {
      if (lecturerId && rating.lecturerId === lecturerId) {
        return true;
      }
      return normalizedLecturerName && normalize(rating.lecturerName) === normalizedLecturerName;
    });
  };

  const getRatingsByFaculty = (facultyKey) => {
    return ratings.filter((rating) => rating.faculty === facultyKey);
  };

  const saveRating = async (rating) => {
    validateRating(rating);
    const submittedAt = new Date().toISOString();
    const ratingId = `${rating.studentId}_${rating.moduleId}`;
    const existingRating = ratings.find((entry) => entry.id === ratingId);
    await setDoc(doc(db, 'ratings', ratingId), {
      ...rating,
      comment: (rating.comment || '').trim(),
      courseCode: (rating.courseCode || '').trim().toUpperCase(),
      courseName: (rating.courseName || '').trim(),
      lecturerEmail: (rating.lecturerEmail || '').trim(),
      lecturerName: (rating.lecturerName || '').trim(),
      studentName: (rating.studentName || '').trim(),
      submittedAt: existingRating?.submittedAt || submittedAt,
      updatedAt: submittedAt,
    }, { merge: true });
    return ratingId;
  };

  const deleteRating = async (ratingId) => {
    if (!(ratingId || '').trim()) {
      throw new Error('Rating ID is required.');
    }
    await deleteDoc(doc(db, 'ratings', ratingId));
  };

  const value = useMemo(() => ({
    ratings,
    loading,
    getRatingsForStudent,
    getRatingsForLecturer,
    getRatingsByFaculty,
    saveRating,
    deleteRating,
  }), [ratings, loading]);

  return (
    <RatingsContext.Provider value={value}>
      {children}
    </RatingsContext.Provider>
  );
}
