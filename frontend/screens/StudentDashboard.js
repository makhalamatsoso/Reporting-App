import React, { useState, useEffect } from 'react';
import {View, Text, TouchableOpacity, ScrollView, StyleSheet,StatusBar, Alert, TextInput, ActivityIndicator,KeyboardAvoidingView, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAssignments } from '../AssignmentsContext';
import { useRatings } from '../RatingsContext';
import { useReports } from '../ReportsContext';

// Theme
const ST_ACCENT = '#1D9E75';
const ST_LIGHT = '#E1F5EE';
const ST_DARK = '#085041';

// Faculty options - ONLY FICT
const FACULTY_OPTIONS = [
  { key: 'FICT', label: 'Faculty of Information and Communication Technology' },
];

const TABS = ['Monitoring', 'Attendance', 'Rating'];

// Firebase profile hook
function useUserProfile() {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) { setLoadingProfile(false); return; }
    const getInitials = (name) => {
      if (!name) return '??';
      const parts = name.trim().split(' ').filter(Boolean);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };
    getDoc(doc(db, 'users', currentUser.uid))
      .then((snap) => {
        const name = snap.exists() ? (snap.data().name || currentUser.email) : (currentUser.displayName || currentUser.email);
        setProfile({ name, email: currentUser.email, initials: getInitials(name) });
      })
      .catch(() => {
        const name = currentUser.displayName || currentUser.email;
        setProfile({ name, email: currentUser.email, initials: name.slice(0, 2).toUpperCase() });
      })
      .finally(() => setLoadingProfile(false));
  }, []);

  return { profile, loadingProfile };
}

// Save student data to Firebase
async function saveStudentData(userId, enrollment) {
  try {
    const studentRef = doc(db, 'students', userId);
    await setDoc(studentRef, {
      userId,
      enrollment,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    return true;
  } catch (error) {
    console.error('Error saving student data:', error);
    return false;
  }
}

//Shared UI Components

function KpiCard({ label, value, note, valueColor }) {
  return (
    <View style={s.kpiCard}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={[s.kpiValue, valueColor && { color: valueColor }]}>{value}</Text>
      {note ? <Text style={s.kpiNote}>{note}</Text> : null}
    </View>
  );
}

function Badge({ label, type = 'gray' }) {
  const p = {
    green:  { bg: '#EAF3DE', text: '#27500A' },
    amber:  { bg: '#FAEEDA', text: '#633806' },
    blue:   { bg: '#E6F1FB', text: '#0C447C' },
    coral:  { bg: '#FAECE7', text: '#712B13' },
    gray:   { bg: '#F1EFE8', text: '#444441' },
    teal:   { bg: '#E1F5EE', text: '#085041' },
    purple: { bg: '#EEEDFE', text: '#3C3489' },
  };
  const c = p[type] || p.gray;
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      <Text style={[s.badgeText, { color: c.text }]}>{label}</Text>
    </View>
  );
}

function Card({ children, style }) {
  return <View style={[s.card, style]}>{children}</View>;
}

function SectionHeader({ title, subtitle }) {
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={s.sectionTitle}>{title}</Text>
      {subtitle ? <Text style={s.sectionSub}>{subtitle}</Text> : null}
    </View>
  );
}

function ProgressRow({ label, sub, pct, color }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={{ fontSize: 13, fontWeight: '500', color: '#111' }} numberOfLines={1}>{label}</Text>
          {sub ? <Text style={{ fontSize: 11, color: '#888' }}>{sub}</Text> : null}
        </View>
        <Text style={{ fontSize: 13, fontWeight: '600', color }}>{pct}%</Text>
      </View>
      <View style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${Math.min(pct, 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

//Step 1: Enrollment Form
function EnrollmentForm({ profile, initialEnrollment, onComplete, onBackToHome }) {
  const [studentName, setStudentName] = useState(initialEnrollment?.studentName || profile?.name || '');
  const [className,   setClassName]   = useState(initialEnrollment?.className   || '');

  // Keep fields in sync if profile loads after mount
  useEffect(() => {
    setStudentName(initialEnrollment?.studentName || profile?.name || '');
    setClassName(initialEnrollment?.className || '');
  }, [initialEnrollment, profile]);

  const handleContinue = () => {
    if (!studentName.trim()) {
      Alert.alert('Name required', 'Please enter your full name.');
      return;
    }
    if (!className.trim()) {
      Alert.alert('Class required', 'Please enter your class name.');
      return;
    }
    onComplete({
      faculty:     'FICT',
      studentName: studentName.trim(),
      className:   className.trim(),
    });
  };

  return (
    <SafeAreaView style={styles.enrollSafe}>
      <StatusBar barStyle="light-content" backgroundColor={ST_DARK} />

      {/* Header row */}
      <View style={styles.enrollHeader}>
        <TouchableOpacity style={styles.logoutPill} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={styles.logoutPillArrow}>🏠</Text>
          <Text style={styles.logoutPillText}>Home</Text>
        </TouchableOpacity>
        <View style={[styles.roleBadge, { backgroundColor: ST_ACCENT }]}>
          <Text style={styles.roleBadgeText}>ST</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.enrollScroll} keyboardShouldPersistTaps="handled">

          {/* Title block */}
          <View style={styles.enrollTitleBlock}>
            <Text style={styles.stepLabel}>STEP 1 OF 1</Text>
            <Text style={styles.enrollTitle}>Student Dashboard</Text>
            <Text style={styles.enrollSub}>Enter your academic details to set up your dashboard</Text>
          </View>

          {/* Profile card — name + email from Firebase */}
          {profile && (
            <View style={styles.profileCard}>
              <View style={[styles.profileAvatar, { backgroundColor: ST_ACCENT }]}>
                <Text style={styles.profileAvatarText}>{profile.initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{profile.name}</Text>
                <Text style={styles.profileEmail}>{profile.email}</Text>
              </View>
            </View>
          )}

          {/* Form card */}
          <View style={styles.formCard}>
            <Text style={styles.formCardTitle}>Your Academic Details</Text>

            {/* Faculty — fixed, not editable */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Faculty</Text>
              <View style={[styles.fieldInput, { backgroundColor: '#E8E8E8' }]}>
                <Text style={{ fontSize: 13, color: '#555' }}>
                  FICT — Faculty of Information and Communication Technology
                </Text>
              </View>
            </View>

            {/* Full name — pre-filled from Firebase */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Your Full Name</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. Mapaseka Mokoena"
                placeholderTextColor="#bbb"
                value={studentName}
                onChangeText={setStudentName}
              />
            </View>

            {/* Class name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Class Name</Text>
              <TextInput
                style={styles.fieldInput}
                placeholder="e.g. BSc Software Engineering Year 2"
                placeholderTextColor="#bbb"
                value={className}
                onChangeText={setClassName}
              />
            </View>

            <TouchableOpacity
              style={[styles.continueBtn, { backgroundColor: ST_DARK }]}
              onPress={handleContinue}
              activeOpacity={0.85}
            >
              <Text style={styles.continueBtnText}>Continue to Dashboard →</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

//Monitoring Tab 

function MonitoringTab({ enrollment, profile, assignedModules, classReports }) {
  const attendanceEntries = assignedModules.map((module) => {
    const matchingReports = classReports.filter((report) => report.courseCode === module.courseCode);
    const registered = Number(module.registeredStudents || 0);
    const averageAttendance = matchingReports.length
      ? Math.round(matchingReports.reduce((sum, report) => sum + (report.studentsPresent || 0), 0) / matchingReports.length)
      : 0;
    const pct = registered > 0 ? Math.round((averageAttendance / registered) * 100) : 0;
    return { id: module.id, name: module.courseName, code: module.courseCode, lecturer: module.lecturerName, reports: matchingReports.length, registered, pct };
  });

  const attColor = (p) => p >= 80 ? '#3B6D11' : p >= 60 ? '#BA7517' : '#D85A30';
  const overall      = attendanceEntries.length ? Math.round(attendanceEntries.reduce((sum, e) => sum + e.pct, 0) / attendanceEntries.length) : 0;
  const atRisk       = attendanceEntries.filter((e) => e.pct > 0 && e.pct < 80).length;
  const goodStanding = attendanceEntries.filter((e) => e.pct >= 80).length;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="My Academic Overview" subtitle={`${enrollment.className} · ${enrollment.faculty}`} />

      <Card style={{ marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={[s.avatar, { backgroundColor: ST_ACCENT }]}>
            <Text style={s.avatarText}>{profile.initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.studentName}>{enrollment.studentName || profile.name}</Text>
            <Text style={s.rowSub}>{enrollment.className}</Text>
            <Text style={s.rowSub}>{FACULTY_OPTIONS.find(f => f.key === enrollment.faculty)?.label}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Badge label={`${assignedModules.length} modules`} type="blue" />
            <Badge label={`${classReports.length} lectures`}  type="teal" />
          </View>
        </View>
      </Card>

      <View style={s.kpiGrid}>
        <KpiCard label="Average attendance" value={`${overall}%`} note={overall >= 80 ? 'Good standing' : 'Needs support'} valueColor={overall >= 80 ? '#3B6D11' : '#D85A30'} />
        <KpiCard label="Modules"       value={assignedModules.length} note="assigned to your class" />
        <KpiCard label="Good standing" value={goodStanding}           note="above 80%"  valueColor="#3B6D11" />
        <KpiCard label="At risk"       value={atRisk}                 note="below 80%"  valueColor={atRisk > 0 ? '#D85A30' : '#3B6D11'} />
      </View>

      <Card>
        <Text style={s.cardTitle}>Attendance by module</Text>
        {attendanceEntries.map((m) => (
          <ProgressRow key={m.id} label={m.name} sub={`${m.reports} report${m.reports !== 1 ? 's' : ''} · ${m.lecturer}`} pct={m.pct} color={attColor(m.pct)} />
        ))}
        {attendanceEntries.length === 0 && <Text style={s.rowSub}>No modules assigned to your class yet.</Text>}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Assigned classes and lecturers</Text>
        {assignedModules.map((m, i) => {
          const entry = attendanceEntries.find((e) => e.id === m.id);
          const pct   = entry?.pct || 0;
          return (
            <View key={m.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{m.courseName}</Text>
                <Text style={s.rowSub}>{m.courseCode}</Text>
                <Text style={s.rowSub}>Lecturer: {m.lecturerName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Badge label={`${m.registeredStudents || 0} students`} type="blue" />
                <Badge label={pct >= 80 ? 'Good' : pct >= 60 ? 'Warning' : pct > 0 ? 'At risk' : 'No reports'} type={pct >= 80 ? 'green' : pct >= 60 ? 'amber' : pct > 0 ? 'coral' : 'gray'} />
              </View>
            </View>
          );
        })}
        {assignedModules.length === 0 && <Text style={s.rowSub}>No classes assigned to you yet.</Text>}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Recent lectures for your class</Text>
        {classReports.slice(0, 5).map((report, i) => (
          <View key={report.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{report.courseName}</Text>
              <Text style={s.rowSub}>{report.date} · {report.scheduledTime || 'Time not set'}</Text>
              <Text style={s.rowSub}>{report.lecturerName} · {report.venue || 'Venue not set'}</Text>
            </View>
            <Badge label={`Week ${report.week || '-'}`} type="teal" />
          </View>
        ))}
        {classReports.length === 0 && <Text style={s.rowSub}>No lecture reports submitted for your class yet.</Text>}
      </Card>
    </ScrollView>
  );
}

//Attendance Tab

function AttendanceTab({ classReports }) {
  const [selectedId, setSelectedId] = useState(null);
  const lecturers = new Set(classReports.map((r) => r.lecturerName).filter(Boolean)).size;
  const modules   = new Set(classReports.map((r) => r.courseCode).filter(Boolean)).size;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Assigned Lectures" subtitle="Lecture records submitted for your class." />

      <View style={s.kpiGrid}>
        <KpiCard label="Lectures"  value={classReports.length}                            note="recorded sessions" valueColor={ST_ACCENT} />
        <KpiCard label="Modules"   value={modules}                                         note="covered"           valueColor="#185FA5" />
        <KpiCard label="Lecturers" value={lecturers}                                       note="teaching"          valueColor="#3B6D11" />
        <KpiCard label="Reviewed"  value={classReports.filter((r) => r.feedback).length}  note="with PRL feedback" />
      </View>

      <Card>
        <Text style={s.cardTitle}>Lecture history — tap to expand</Text>
        {classReports.map((ss, i) => (
          <TouchableOpacity key={ss.id} style={[s.tableRow, i === 0 && s.tableRowFirst]} onPress={() => setSelectedId(selectedId === ss.id ? null : ss.id)} activeOpacity={0.75}>
            <View style={[s.datePill, { backgroundColor: '#E6F1FB' }]}>
              <Text style={[s.datePillDay, { color: '#185FA5' }]}>{(ss.date || '').split(' ')[0] || '--'}</Text>
              <Text style={[s.datePillMon, { color: '#185FA5' }]}>{(ss.date || '').split(' ')[1] || '--'}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.rowTitle}>{ss.courseName}</Text>
              <Text style={s.rowSub}>{ss.courseCode} · {ss.scheduledTime || 'Time not set'}</Text>
              {selectedId === ss.id && (
                <>
                  <Text style={s.rowSub}>Lecturer: {ss.lecturerName}</Text>
                  <Text style={s.rowSub}>Venue: {ss.venue || 'Not set'}</Text>
                  <Text style={s.rowSub}>Week {ss.week || '-'}</Text>
                  <Text style={s.rowSub}>Topic: {ss.topicTaught || 'Not provided'}</Text>
                </>
              )}
            </View>
            <Badge label={ss.feedback ? 'Reviewed' : 'Submitted'} type={ss.feedback ? 'green' : 'blue'} />
          </TouchableOpacity>
        ))}
        {classReports.length === 0 && <Text style={s.rowSub}>No lectures assigned to your class yet.</Text>}
      </Card>

      <Card style={{ borderLeftWidth: 3, borderLeftColor: ST_ACCENT }}>
        <Text style={s.cardTitle}>Lecture Visibility</Text>
        <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>
          This view only shows classes and lecture reports linked to your class assignment.
        </Text>
      </Card>
    </ScrollView>
  );
}

//Rating Tab

function RatingTab({ enrollment, profile, assignedModules }) {
  const { getRatingsForStudent, saveRating, deleteRating, loading } = useRatings();
  const [activeId, setActiveId] = useState(null);
  const [drafts,   setDrafts]   = useState({});

  const studentRatings  = auth.currentUser ? getRatingsForStudent(auth.currentUser.uid) : [];
  const ratingsByModule = Object.fromEntries(studentRatings.map((r) => [r.moduleId, r]));

  const updateDraft = (moduleId, field, value, fallback) => {
    setDrafts((prev) => ({ ...prev, [moduleId]: { ...(prev[moduleId] || fallback), [field]: value } }));
  };

  const getDraft = (module) => {
    const existing = ratingsByModule[module.id];
    return drafts[module.id] || { rating: existing?.rating || 0, comment: existing?.comment || '' };
  };

  const submitRating = async (module) => {
    const draft    = getDraft(module);
    const existing = ratingsByModule[module.id];
    if (!draft.rating) { Alert.alert('Select a rating', 'Please tap a star first.'); return; }
    try {
      await saveRating({
        studentId:    auth.currentUser?.uid || '',
        studentName:  enrollment.studentName || profile?.name || auth.currentUser?.email || 'Student',
        faculty:      enrollment.faculty,
        className:    enrollment.className,
        moduleId:     module.id,
        courseName:   module.courseName,
        courseCode:   module.courseCode,
        lecturerId:   module.lecturerId,
        lecturerName: module.lecturerName,
        lecturerEmail: module.lecturerEmail || '',
        rating:  draft.rating,
        comment: draft.comment || '',
      });
      setDrafts((prev) => ({ ...prev, [module.id]: { rating: draft.rating, comment: draft.comment || '' } }));
      setActiveId(null);
      Alert.alert(existing ? 'Rating updated' : 'Rating submitted', existing ? `Your feedback for ${module.courseName} was updated.` : `Thank you for rating ${module.courseName}!`);
    } catch (error) {
      Alert.alert('Rating failed', error.message || 'Could not save your rating. Please try again.');
    }
  };

  const handleDeleteRating = (module) => {
    const existing = ratingsByModule[module.id];
    if (!existing) return;
    Alert.alert('Delete rating', `Remove your rating for ${module.courseName}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deleteRating(existing.id);
          setDrafts((prev) => { const next = { ...prev }; delete next[module.id]; return next; });
          setActiveId(null);
          Alert.alert('Deleted', `Your rating for ${module.courseName} was removed.`);
        } catch (error) {
          Alert.alert('Delete failed', error.message || 'Could not remove your rating.');
        }
      }},
    ]);
  };

  const StarRow = ({ val, onChange, disabled }) => (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1,2,3,4,5].map(n => (
        <TouchableOpacity key={n} onPress={() => !disabled && onChange(n)} activeOpacity={disabled ? 1 : 0.7}>
          <Text style={{ fontSize: 26, color: n <= val ? '#BA7517' : '#ddd' }}>★</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const STAR_LABEL = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  const rated = assignedModules.filter((m) => Boolean(ratingsByModule[m.id])).length;
  const avg   = rated > 0
    ? (assignedModules.filter((m) => ratingsByModule[m.id]).reduce((sum, m) => sum + (ratingsByModule[m.id]?.rating || 0), 0) / rated).toFixed(1)
    : '—';

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Rate Your Lecturers" subtitle="Your feedback helps improve teaching quality" />

      <View style={s.kpiGrid}>
        <KpiCard label="Modules"   value={assignedModules.length}         note="to rate"           valueColor={ST_ACCENT} />
        <KpiCard label="Submitted" value={rated}                           note="ratings done"      valueColor="#3B6D11" />
        <KpiCard label="Pending"   value={assignedModules.length - rated} note="awaiting feedback"  valueColor={assignedModules.length - rated > 0 ? '#BA7517' : '#3B6D11'} />
        <KpiCard label="Your avg"  value={avg}                            note="rating given" />
      </View>

      {loading && assignedModules.length === 0 && <Card><Text style={s.rowSub}>Loading ratings...</Text></Card>}
      {assignedModules.length === 0 && !loading && (
        <Card><Text style={{ fontSize: 13, color: '#666', lineHeight: 20 }}>No modules assigned to your class yet.</Text></Card>
      )}

      {assignedModules.map((mod) => {
        const existing = ratingsByModule[mod.id];
        const draft    = getDraft(mod);
        const isDone   = Boolean(existing);
        const isOpen   = activeId === mod.id;
        return (
          <Card key={mod.id} style={isDone && { borderLeftWidth: 3, borderLeftColor: ST_ACCENT }}>
            <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'flex-start' }} onPress={() => setActiveId(isOpen ? null : mod.id)} activeOpacity={0.75}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle} numberOfLines={1}>{mod.courseName}</Text>
                <Text style={s.rowSub}>{mod.courseCode} · {mod.lecturerName}</Text>
                <Text style={s.rowSub}>{mod.programmeName}</Text>
                <View style={{ marginTop: 8 }}>
                  <StarRow val={draft.rating} onChange={(v) => updateDraft(mod.id, 'rating', v, draft)} disabled={!isOpen} />
                </View>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6, marginLeft: 8 }}>
                {isDone ? <Badge label={isOpen ? 'Editing' : 'Submitted'} type={isOpen ? 'amber' : 'green'} /> : <Badge label={isOpen ? 'Rating...' : 'Tap to rate'} type={isOpen ? 'amber' : 'gray'} />}
                {(isDone || draft.rating > 0) && <Text style={{ fontSize: 20, fontWeight: '700', color: '#BA7517' }}>{(existing?.rating || draft.rating).toFixed(1)}</Text>}
              </View>
            </TouchableOpacity>

            {isOpen && (
              <View style={{ marginTop: 16, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.08)', paddingTop: 14 }}>
                <StarRow val={draft.rating} onChange={(v) => updateDraft(mod.id, 'rating', v, draft)} disabled={false} />
                <Text style={{ fontSize: 12, color: '#888', marginTop: 6, marginBottom: 14 }}>{STAR_LABEL[draft.rating] || 'Tap a star to rate'}</Text>
                <TextInput
                  style={[s.fieldInput, { height: 90, textAlignVertical: 'top', marginBottom: 14 }]}
                  placeholder={`Share your experience with ${mod.lecturerName}...`}
                  placeholderTextColor="#bbb"
                  value={draft.comment}
                  onChangeText={(v) => updateDraft(mod.id, 'comment', v, draft)}
                  multiline
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity style={[s.btnPrimary, { flex: 1, backgroundColor: ST_ACCENT }]} onPress={() => submitRating(mod)} activeOpacity={0.85}>
                    <Text style={s.btnPrimaryText}>{isDone ? 'Update rating' : 'Submit rating'}</Text>
                  </TouchableOpacity>
                  {isDone && (
                    <TouchableOpacity style={[s.btnGhost, { borderColor: '#E1B5AA', backgroundColor: '#FAECE7' }]} onPress={() => handleDeleteRating(mod)} activeOpacity={0.8}>
                      <Text style={[s.btnGhostText, { color: '#7A2312' }]}>Delete</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={s.btnGhost} onPress={() => setActiveId(null)} activeOpacity={0.8}>
                    <Text style={s.btnGhostText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
                {isDone && (
                  <Text style={{ fontSize: 12, color: '#888', marginTop: 12 }}>
                    Saved: <Text style={{ fontWeight: '700', color: '#0A0A0F' }}>{STAR_LABEL[existing?.rating] || existing?.rating}</Text>
                    {existing?.comment ? ` · "${existing.comment}"` : ''}
                  </Text>
                )}
              </View>
            )}
          </Card>
        );
      })}

      {assignedModules.length > 0 && rated === assignedModules.length && (
        <Card style={{ borderLeftWidth: 3, borderLeftColor: ST_ACCENT, backgroundColor: ST_LIGHT }}>
          <Text style={[s.cardTitle, { color: ST_DARK }]}>All ratings submitted!</Text>
          <Text style={{ fontSize: 13, color: ST_DARK, lineHeight: 20, opacity: 0.8 }}>
            Thank you! Your feedback is now visible to the lecturer, PRL, and PL dashboards.
          </Text>
        </Card>
      )}
    </ScrollView>
  );
}

//Inner Dashboard 

function InnerDashboard({ enrollment, profile, onEditEnrollment, onBackToHome, assignedModules, classReports }) {
  const [activeTab, setActiveTab] = useState('Monitoring');
  const TAB_ICONS = { Monitoring: '◈', Attendance: '◉', Rating: '★' };

  const renderTab = () => {
    switch (activeTab) {
      case 'Monitoring': return <MonitoringTab enrollment={enrollment} profile={profile} assignedModules={assignedModules} classReports={classReports} />;
      case 'Attendance': return <AttendanceTab classReports={classReports} />;
      case 'Rating':     return <RatingTab enrollment={enrollment} profile={profile} assignedModules={assignedModules} />;
      default:           return null;
    }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: ST_DARK }]}>
      <StatusBar barStyle="light-content" backgroundColor={ST_DARK} />

      <View style={[s.topBar, { backgroundColor: ST_DARK }]}>
        <TouchableOpacity style={[s.backBtn, { backgroundColor: ST_ACCENT + '33' }]} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={s.backBtnText}>🏠</Text>
        </TouchableOpacity>
        <View style={[s.rolePill, { backgroundColor: ST_ACCENT }]}>
          <Text style={s.rolePillText}>ST</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.topBarTitle}>Student Dashboard</Text>
          <Text style={s.topBarSub}>{enrollment.faculty} · {enrollment.studentName || profile.name}</Text>
        </View>
        <TouchableOpacity style={[s.facultyChip, { borderColor: ST_ACCENT + '44', backgroundColor: ST_ACCENT + '22' }]} onPress={onEditEnrollment} activeOpacity={0.8}>
          <Text style={[s.chipText, { color: '#fff' }]}>Edit ✎</Text>
        </TouchableOpacity>
      </View>

      <View style={s.tabBarWrap}>
        <View style={{ flexDirection: 'row' }}>
          {TABS.map(tab => (
            <TouchableOpacity key={tab} style={[s.tabBtn, activeTab === tab && { borderBottomColor: ST_ACCENT, borderBottomWidth: 2 }]} onPress={() => setActiveTab(tab)} activeOpacity={0.75}>
              <Text style={[s.tabIcon,    activeTab === tab && { color: ST_ACCENT }]}>{TAB_ICONS[tab]}</Text>
              <Text style={[s.tabBtnText, activeTab === tab && { color: ST_ACCENT, fontWeight: '600' }]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={{ flex: 1, backgroundColor: '#F5F5F3' }}>{renderTab()}</View>
    </SafeAreaView>
  );
}

//Root Export 

export default function StudentDashboard({ navigation }) {
  const [enrollment,        setEnrollment]        = useState(null);
  const [loadingEnrollment, setLoadingEnrollment] = useState(true);
  const [editingEnrollment, setEditingEnrollment] = useState(false);

  const { profile, loadingProfile }                        = useUserProfile();
  const { getAssignmentsForClass, loading: loadingAssignments } = useAssignments();
  const { getReportsByClass,      loading: loadingReports }     = useReports();

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) { setLoadingEnrollment(false); return; }
    getDoc(doc(db, 'students', currentUser.uid))
      .then((snap) => {
        if (snap.exists() && snap.data().enrollment) setEnrollment(snap.data().enrollment);
      })
      .finally(() => setLoadingEnrollment(false));
  }, []);

  const handleBackToHome = () => navigation.goBack();

  const assignedModules = enrollment ? getAssignmentsForClass({ facultyKey: enrollment.faculty, className: enrollment.className }) : [];
  const classReports    = enrollment ? getReportsByClass({ faculty: enrollment.faculty, className: enrollment.className }) : [];

  if (loadingProfile || loadingEnrollment || loadingAssignments || loadingReports) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: ST_DARK, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={ST_ACCENT} />
        <Text style={{ color: 'rgba(255,255,255,0.4)', marginTop: 12, fontSize: 13 }}>
          {loadingProfile ? 'Loading profile...' : loadingEnrollment ? 'Loading enrollment...' : loadingAssignments ? 'Loading modules...' : 'Loading lectures...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (!enrollment || editingEnrollment) {
    return (
      <EnrollmentForm
        profile={profile}
        initialEnrollment={enrollment}
        onComplete={(data) => {
          setEnrollment(data);
          setEditingEnrollment(false);
          const userId = auth.currentUser?.uid;
          if (userId) saveStudentData(userId, data);
        }}
        onBackToHome={handleBackToHome}
      />
    );
  }

  return (
    <InnerDashboard
      enrollment={enrollment}
      profile={profile}
      assignedModules={assignedModules}
      classReports={classReports}
      onEditEnrollment={() => setEditingEnrollment(true)}
      onBackToHome={handleBackToHome}
    />
  );
}

//Enrollment form styles 
const styles = StyleSheet.create({
  enrollSafe:        { flex: 1, backgroundColor: ST_DARK },
  enrollHeader:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  logoutPill:        { flexDirection: 'row', alignItems: 'center', backgroundColor: ST_ACCENT + '33', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  logoutPillArrow:   { color: ST_LIGHT, fontSize: 15, fontWeight: '700', marginRight: 4 },
  logoutPillText:    { color: ST_LIGHT, fontSize: 13, fontWeight: '600', opacity: 0.85 },
  roleBadge:         { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  roleBadgeText:     { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  enrollScroll:      { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36 },
  enrollTitleBlock:  { marginBottom: 20 },
  stepLabel:         { color: 'rgba(255,255,255,0.35)', fontSize: 10, fontWeight: '700', letterSpacing: 2, marginBottom: 6 },
  enrollTitle:       { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginBottom: 6 },
  enrollSub:         { color: 'rgba(255,255,255,0.45)', fontSize: 13, lineHeight: 19 },
  profileCard:       { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 12, padding: 14, marginBottom: 16 },
  profileAvatar:     { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profileAvatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  profileName:       { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  profileEmail:      { color: 'rgba(255,255,255,0.45)', fontSize: 11 },
  formCard:          { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)', marginBottom: 16 },
  formCardTitle:     { fontSize: 13, fontWeight: '700', color: '#111', marginBottom: 18, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldGroup:        { marginBottom: 14 },
  fieldLabel:        { fontSize: 11, color: '#888', fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  fieldInput:        { backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 13, color: '#111' },
  continueBtn:       { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  continueBtnText:   { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
});

// Shared dashboard styles 
const s = StyleSheet.create({
  safe:           { flex: 1 },
  topBar:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  backBtn:        { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  backBtnText:    { color: '#fff', fontSize: 22, lineHeight: 26 },
  rolePill:       { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  rolePillText:   { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  topBarTitle:    { color: '#fff', fontSize: 14, fontWeight: '600' },
  topBarSub:      { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 1 },
  facultyChip:    { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, gap: 6 },
  chipText:       { fontSize: 12, fontWeight: '600' },
  tabBarWrap:     { backgroundColor: '#fff', borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.1)' },
  tabBtn:         { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent', gap: 3 },
  tabIcon:        { fontSize: 13, color: '#ccc' },
  tabBtnText:     { fontSize: 11, color: '#aaa' },
  tabContent:     { padding: 16, paddingBottom: 36 },
  sectionTitle:   { fontSize: 18, fontWeight: '600', color: '#111', marginBottom: 4 },
  sectionSub:     { fontSize: 13, color: '#888', lineHeight: 18 },
  kpiGrid:        { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16, marginTop: 4 },
  kpiCard:        { flex: 1, minWidth: '44%', backgroundColor: '#F1EFE8', borderRadius: 10, padding: 14 },
  kpiLabel:       { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  kpiValue:       { fontSize: 26, fontWeight: '600', color: '#111', lineHeight: 30 },
  kpiNote:        { fontSize: 11, color: '#888', marginTop: 3 },
  card:           { backgroundColor: '#fff', borderRadius: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)', padding: 16, marginBottom: 14 },
  cardTitle:      { fontSize: 13, fontWeight: '600', color: '#111', marginBottom: 12 },
  tableRow:       { flexDirection: 'row', alignItems: 'center', borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.07)', paddingVertical: 11 },
  tableRowFirst:  { borderTopWidth: 0 },
  rowTitle:       { fontSize: 13, fontWeight: '500', color: '#111', marginBottom: 2 },
  rowSub:         { fontSize: 11, color: '#888', marginBottom: 1 },
  badge:          { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20 },
  badgeText:      { fontSize: 11, fontWeight: '600' },
  progressTrack:  { height: 6, backgroundColor: '#E8E8E4', borderRadius: 4, overflow: 'hidden', marginTop: 5 },
  progressFill:   { height: 6, borderRadius: 4 },
  avatar:         { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText:     { color: '#fff', fontSize: 16, fontWeight: '700' },
  studentName:    { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 2 },
  datePill:       { width: 40, borderRadius: 8, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  datePillDay:    { fontSize: 15, fontWeight: '700', lineHeight: 18 },
  datePillMon:    { fontSize: 9, fontWeight: '600', letterSpacing: 0.5 },
  fieldInput:     { backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 8, padding: 10, fontSize: 13, color: '#111' },
  btnPrimary:     { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
  btnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  btnGhost:       { borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.15)', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  btnGhostText:   { color: '#555', fontSize: 13 },
});