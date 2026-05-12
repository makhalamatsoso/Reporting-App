import React, { useState, useEffect } from 'react';
import {View, Text, TouchableOpacity, ScrollView, StyleSheet,StatusBar, Alert, TextInput, ActivityIndicator,
KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import LectureReportForm from '../components/LectureReportForm';
import { useReports } from '../ReportsContext';
import { useAssignments } from '../AssignmentsContext';
import { useRatings } from '../RatingsContext';

// Theme 
const LC_ACCENT = '#185FA5';
const LC_LIGHT = '#E6F1FB';
const LC_DARK = '#042C53';
// Faculty options - ONLY FICT
const FACULTY_OPTIONS = [
  { key: 'FICT', label: 'Faculty of Information and Communication Technology' },
];
const TABS = ['Classes', 'Reports', 'Monitoring', 'Rating', 'Attendance'];
// Firebase profile hook
function useUserProfile() {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoading] = useState(true);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) { setLoading(false); return; }

    const getInitials = (name) => {
      if (!name) return '??';
      const parts = name.trim().split(' ').filter(Boolean);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };

    getDoc(doc(db, 'users', user.uid))
      .then((snap) => {
        const name = snap.exists()
          ? (snap.data().name || user.email)
          : (user.displayName || user.email);
        setProfile({ name, email: user.email, initials: getInitials(name) });
      })
      .catch(() => {
        const name = user.displayName || user.email;
        setProfile({ name, email: user.email, initials: name.slice(0, 2).toUpperCase() });
      })
      .finally(() => setLoading(false));
  }, []);

  return { profile, loadingProfile };
}
// Save lecturer data to Firebase
async function saveLecturerData(userId, setup) {
  try {
    await setDoc(doc(db, 'lecturers', userId), {
      userId,
      setup,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    return true;
  } catch (e) {
    console.error('saveLecturerData:', e);
    return false;
  }
}

function buildProgrammesFromAssignments(assignments) {
  const grouped = {};

  assignments.forEach((assignment) => {
    const programmeName = assignment.programmeName || assignment.className || 'Unassigned Programme';
    if (!grouped[programmeName]) {
      grouped[programmeName] = {
        id: programmeName,
        name: programmeName,
        modules: [],
      };
    }

      grouped[programmeName].modules.push({
        id: assignment.id,
        name: assignment.courseName,
        code: assignment.courseCode,
        students: Number(assignment.registeredStudents || assignment.studentsRegistered || 0),
        programmeName,
        lecturerName: assignment.lecturerName,
        lecturerId: assignment.lecturerId,
        lecturerEmail: assignment.lecturerEmail || '',
      });
    });

  return Object.values(grouped);
}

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
    green: { bg: '#EAF3DE', text: '#27500A' },
    amber: { bg: '#FAEEDA', text: '#633806' },
    blue: { bg: '#E6F1FB', text: '#0C447C' },
    coral: { bg: '#FAECE7', text: '#712B13' },
    gray: { bg: '#F1EFE8', text: '#444441' },
    teal: { bg: '#E1F5EE', text: '#085041' },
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
// STEP 1: Faculty & Personal Info 
function FacultyStep({ profile, initialSetup, onComplete, onBackToHome }) {
  const [faculty, setFaculty] = useState(initialSetup?.faculty || 'FICT');
  const [lecturerName, setLecturerName] = useState(initialSetup?.lecturerName || profile?.name || '');
  const [showPicker, setShowPicker] = useState(false);

  const selectedFac = FACULTY_OPTIONS.find(f => f.key === faculty);

  useEffect(() => {
    setFaculty(initialSetup?.faculty || 'FICT');
    setLecturerName(initialSetup?.lecturerName || profile?.name || '');
  }, [initialSetup, profile]);

  const handleContinue = () => {
    if (!lecturerName.trim()) { 
      Alert.alert('Name required', 'Please enter your name.'); 
      return; 
    }
    onComplete({ faculty, lecturerName: lecturerName.trim() });
  };

  return (
    <SafeAreaView style={st.enrollSafe}>
      <StatusBar barStyle="light-content" backgroundColor={LC_DARK} />

      <View style={st.enrollHeader}>
        <TouchableOpacity style={st.logoutPill} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={st.logoutPillArrow}>🏠</Text>
          <Text style={st.logoutPillText}>Home</Text>
        </TouchableOpacity>
        <View style={[st.roleBadge, { backgroundColor: LC_ACCENT }]}>
          <Text style={st.roleBadgeText}>LC</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.enrollScroll} keyboardShouldPersistTaps="handled">
          <View style={st.enrollTitleBlock}>
            <Text style={st.stepLabel}>STEP 1 OF 1</Text>
            <Text style={st.enrollTitle}>Lecturer Dashboard</Text>
            <Text style={st.enrollSub}>Enter your details to set up your personal dashboard</Text>
          </View>

          {profile && (
            <View style={st.profileCard}>
              <View style={[st.profileAvatar, { backgroundColor: LC_ACCENT }]}>
                <Text style={st.profileAvatarText}>{profile.initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={st.profileName}>{profile.name}</Text>
                <Text style={st.profileEmail}>{profile.email}</Text>
              </View>
            </View>
          )}

          <View style={st.formCard}>
            <Text style={st.formCardTitle}>Your Academic Details</Text>

            <View style={st.fieldGroup}>
              <Text style={st.fieldLabel}>Faculty</Text>
              <View style={[st.fieldInput, { backgroundColor: '#E8E8E8' }]}>
                <Text style={{ fontSize: 13, color: '#111' }}>FICT — Faculty of Information and Communication Technology</Text>
              </View>
            </View>

            <View style={st.fieldGroup}>
              <Text style={st.fieldLabel}>Your Full Name</Text>
              <TextInput
                style={st.fieldInput}
                placeholder="e.g. Mr. Thato Makheka"
                placeholderTextColor="#bbb"
                value={lecturerName}
                onChangeText={setLecturerName}
              />
            </View>

            <TouchableOpacity style={[st.continueBtn, { backgroundColor: LC_DARK }]} onPress={handleContinue} activeOpacity={0.85}>
              <Text style={st.continueBtnText}>Continue to Dashboard →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
// TAB: Classes 
function ClassesTab({ setup, assignedProgrammes }) {
  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="My Classes" subtitle={`Your assigned programmes and modules in ${setup.faculty}`} />

      {assignedProgrammes.length === 0 && (
        <Card>
          <Text style={{ fontSize: 13, color: '#666', lineHeight: 20 }}>
            No modules have been assigned to you yet by the Program Leader.
          </Text>
        </Card>
      )}

      {assignedProgrammes.map(prog => (
        <Card key={prog.id}>
          <Text style={s.cardTitle}>{prog.name}</Text>
          {prog.modules.length === 0
            ? <Text style={{ fontSize: 12, color: '#aaa', textAlign: 'center', paddingVertical: 10 }}>No modules added</Text>
            : prog.modules.map((mod, i) => (
              <View key={mod.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{mod.name}</Text>
                  <Text style={s.rowSub}>{mod.code}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={[s.rowTitle, { color: LC_ACCENT }]}>{mod.students} students</Text>
                  <Badge label="Active" type="green" />
                </View>
              </View>
            ))
          }
        </Card>
      ))}
    </ScrollView>
  );
}
// TAB: Reports 
function ReportsTab({ setup, reports, onAddReport, onDeleteReport, assignedProgrammes }) {
  const [view, setView] = useState('list');
  const [detail, setDetail] = useState(null);
  const [reportFormVisible, setReportFormVisible] = useState(false);

  const myReports = reports || [];

  const handleDeleteReport = (report) => {
    Alert.alert(
      'Delete report',
      `Remove the Week ${report.week} report for ${report.courseCode}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await onDeleteReport(report);
              if (detail?.id === report.id) {
                setView('list');
                setDetail(null);
              }
              Alert.alert('Deleted', 'Lecture report removed successfully.');
            } catch (error) {
              Alert.alert('Delete failed', error.message || 'We could not remove the report.');
            }
          },
        },
      ]
    );
  };

  if (view === 'detail' && detail) {
    const live = myReports.find(r => r.id === detail.id) || detail;
    const pct = Math.round((live.studentsPresent / live.studentsRegistered) * 100);
    return (
      <ScrollView contentContainerStyle={s.tabContent}>
        <TouchableOpacity onPress={() => { setView('list'); setDetail(null); }} style={s.backLink}>
          <Text style={[s.backLinkText, { color: LC_ACCENT }]}>← Back</Text>
        </TouchableOpacity>
        <SectionHeader title="Report Detail" subtitle={`Week ${live.week} · ${live.date}`} />
        <Card>
          <Text style={s.cardTitle}>Lecture information</Text>
          {[['Faculty', live.faculty], ['Class', live.className || live.programme], ['Course', `${live.courseName} (${live.courseCode})`], ['Venue', live.venue], ['Time', live.scheduledTime], ['Week', `Week ${live.week}`], ['Date', live.date]].map(([k, v], i) => (
            <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
              <Text style={[s.rowSub, { width: 110 }]}>{k}</Text>
              <Text style={[s.rowTitle, { flex: 1, fontWeight: '400' }]}>{v}</Text>
            </View>
          ))}
        </Card>
        <Card>
          <Text style={s.cardTitle}>Attendance</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[['Present', live.studentsPresent, '#3B6D11'], ['Registered', live.studentsRegistered, '#111'], ['Rate', `${pct}%`, pct >= 85 ? '#3B6D11' : '#D85A30']].map(([l, v, c], i) => (
              <View key={i} style={[s.kpiCard, { flex: 1 }]}>
                <Text style={s.kpiLabel}>{l}</Text>
                <Text style={[s.kpiValue, { color: c }]}>{v}</Text>
              </View>
            ))}
          </View>
        </Card>
        <Card>
          <Text style={s.cardTitle}>Content</Text>
          {[['Topic taught', live.topicTaught], ['Learning outcomes', live.learningOutcomes], ['Recommendations', live.recommendations]].map(([k, v], i) => (
            <View key={i} style={{ marginBottom: 14 }}>
              <Text style={s.fieldLabel}>{k}</Text>
              <Text style={{ fontSize: 13, color: '#333', lineHeight: 20 }}>{v || 'None provided'}</Text>
            </View>
          ))}
        </Card>
        <Card>
          <Text style={s.cardTitle}>Manage report</Text>
          <Text style={{ fontSize: 13, color: '#666', lineHeight: 20, marginBottom: 14 }}>
            Remove this report if it was submitted by mistake. This helps keep attendance and monitoring data accurate.
          </Text>
          <TouchableOpacity
            style={{ borderWidth: 0.5, borderColor: '#E1B5AA', backgroundColor: '#FAECE7', borderRadius: 8, paddingVertical: 11, alignItems: 'center' }}
            onPress={() => handleDeleteReport(live)}
            activeOpacity={0.8}
          >
            <Text style={{ color: '#7A2312', fontSize: 13, fontWeight: '600' }}>Delete Report</Text>
          </TouchableOpacity>
        </Card>
        {live.feedback ? (
          <Card style={{ borderLeftWidth: 3, borderLeftColor: '#7F77DD' }}>
            <Text style={[s.cardTitle, { color: '#7F77DD' }]}>📋 PRL Feedback</Text>
            <Text style={{ fontSize: 13, color: '#333', lineHeight: 20, marginBottom: 6 }}>{live.feedback}</Text>
            <Text style={s.rowSub}>Received: {live.feedbackDate}</Text>
          </Card>
        ) : (
          <Card style={{ borderLeftWidth: 3, borderLeftColor: '#E0E0E0' }}>
            <Text style={[s.cardTitle, { color: '#aaa' }]}>⏳ Awaiting PRL Feedback</Text>
            <Text style={{ fontSize: 13, color: '#aaa' }}>Your PRL has not yet reviewed this report.</Text>
          </Card>
        )}
      </ScrollView>
    );
  }

  const withFeedback = myReports.filter(r => r.feedback).length;
  
  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Lecture Reports" subtitle={`Your submitted reports in ${setup.faculty}.`} />

      <TouchableOpacity 
        style={[st.newReportBtn, { backgroundColor: LC_ACCENT }]} 
        onPress={() => setReportFormVisible(true)}
        disabled={assignedProgrammes.length === 0}
        activeOpacity={0.85}
      >
        <Text style={[st.newReportBtnText, assignedProgrammes.length === 0 && { opacity: 0.65 }]}>+ Submit New Lecture Report</Text>
      </TouchableOpacity>

      {assignedProgrammes.length === 0 && (
        <Card>
          <Text style={{ fontSize: 13, color: '#666', lineHeight: 20 }}>
            You can submit a lecture report after the Program Leader assigns at least one module to you.
          </Text>
        </Card>
      )}

      <Card>
        <Text style={s.cardTitle}>Assigned Modules</Text>
        {assignedProgrammes.length === 0 && (
          <Text style={{ textAlign: 'center', color: '#aaa', paddingVertical: 24 }}>No assigned modules yet.</Text>
        )}
        {assignedProgrammes.map((programme) => (
          <View key={programme.id} style={s.tableRowFirst}>
            <Text style={[s.rowTitle, { marginBottom: 8 }]}>{programme.name}</Text>
            {programme.modules.map((module, index) => (
              <View key={module.id} style={[s.tableRow, index === 0 && { borderTopWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{module.name}</Text>
                  <Text style={s.rowSub}>{module.code} · {module.students} registered students</Text>
                </View>
                <Badge label="Assigned" type="blue" />
              </View>
            ))}
          </View>
        ))}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Submitted Reports</Text>
        {myReports.length === 0 && (
          <Text style={{ textAlign: 'center', color: '#aaa', paddingVertical: 24 }}>No reports yet. Tap above to submit your first.</Text>
        )}
        {myReports.map((r, i) => (
          <View key={r.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <TouchableOpacity
              style={{ flex: 1 }}
              onPress={() => { setDetail(r); setView('detail'); }}
              activeOpacity={0.75}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{r.courseName}</Text>
                <Text style={s.rowSub}>{r.courseCode} · Week {r.week} · {r.date}</Text>
                <Text style={s.rowSub}>{r.programme}</Text>
              </View>
            </TouchableOpacity>
            <View style={{ alignItems: 'flex-end', gap: 6, marginLeft: 12 }}>
              <Badge label={`${r.studentsPresent}/${r.studentsRegistered}`} type="green" />
              <Badge label={r.feedback ? 'PRL replied ✓' : 'Pending PRL'} type={r.feedback ? 'purple' : 'gray'} />
              <TouchableOpacity
                style={{ borderWidth: 0.5, borderColor: '#E1B5AA', backgroundColor: '#FAECE7', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }}
                onPress={() => handleDeleteReport(r)}
                activeOpacity={0.8}
              >
                <Text style={{ color: '#7A2312', fontSize: 12, fontWeight: '600' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </Card>

      <LectureReportForm
        visible={reportFormVisible}
        onClose={() => setReportFormVisible(false)}
        onSubmit={onAddReport}
        programmes={assignedProgrammes}
        lecturerName={setup?.lecturerName}
        faculty={setup?.faculty}
        modules={assignedProgrammes.flatMap(p => p.modules)}
      />
    </ScrollView>
  );
}
// TAB: Monitoring
function MonitoringTab({ setup, assignedProgrammes, reports }) {
  const assignedModules = assignedProgrammes.flatMap((programme) => programme.modules);
  const moduleSummaries = assignedModules.map((module) => {
    const moduleReports = reports.filter((report) => report.courseCode === module.code);
    const attendance = moduleReports.length
      ? Math.round(moduleReports.reduce((sum, report) => {
        const registered = Number(report.studentsRegistered || module.students || 0);
        if (!registered) {
          return sum;
        }
        return sum + Math.round(((report.studentsPresent || 0) / registered) * 100);
      }, 0) / moduleReports.length)
      : 0;
    return {
      ...module,
      reports: moduleReports.length,
      attendance,
    };
  });
  const attColor = (p) => p >= 85 ? '#3B6D11' : p >= 70 ? '#BA7517' : '#D85A30';

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Monitoring" subtitle={`Assigned class activity for ${setup.faculty}`} />
    
      <View style={s.kpiGrid}>
        <KpiCard label="Programmes" value={assignedProgrammes.length} note="assigned classes" valueColor={LC_ACCENT} />
        <KpiCard label="Modules" value={assignedModules.length} note="assigned modules" />
        <KpiCard label="Lecture reports" value={reports.length} note="submitted by you" valueColor="#3B6D11" />
        <KpiCard label="Avg attendance" value={`${moduleSummaries.length ? Math.round(moduleSummaries.reduce((sum, module) => sum + module.attendance, 0) / moduleSummaries.length) : 0}%`} note="across your modules" />
      </View>

      <Card>
        <Text style={s.cardTitle}>Attendance by Module</Text>
        {moduleSummaries.map((row, i) => (
          <ProgressRow key={i} label={row.name} sub={`${row.code}`}
            pct={row.attendance} color={attColor(row.attendance)} />
        ))}
        {moduleSummaries.length === 0 && (
          <Text style={s.emptyState}>No modules assigned yet.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Assigned classes and module status</Text>
        {assignedProgrammes.map((programme, programmeIndex) => (
          <View key={programme.id} style={{ marginTop: programmeIndex === 0 ? 0 : 14 }}>
            <Text style={[s.rowTitle, { marginBottom: 8 }]}>{programme.name}</Text>
            {programme.modules.map((module, moduleIndex) => {
              const summary = moduleSummaries.find((entry) => entry.id === module.id);
              return (
                <View key={module.id} style={[s.tableRow, programmeIndex === 0 && moduleIndex === 0 && s.tableRowFirst]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>{module.name}</Text>
                    <Text style={s.rowSub}>{module.code} · {module.students} students</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge label={`${summary?.reports || 0} reports`} type="blue" />
                    <Badge label={summary?.attendance ? `${summary.attendance}%` : 'No reports'} type={summary?.attendance ? 'green' : 'gray'} />
                  </View>
                </View>
              );
            })}
          </View>
        ))}
        {assignedProgrammes.length === 0 && (
          <Text style={s.emptyState}>Your assigned classes will appear here.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// TAB: Rating 
function RatingTab({ setup, assignedModules }) {
  const { getRatingsForLecturer } = useRatings();
  const lecturerRatings = getRatingsForLecturer({
    lecturerId: auth.currentUser?.uid,
    lecturerName: setup?.lecturerName,
  });
  const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

  const moduleSummaries = assignedModules.map((module) => {
    const ratings = lecturerRatings.filter((rating) => rating.moduleId === module.id);
    const average = ratings.length
      ? (ratings.reduce((sum, rating) => sum + rating.rating, 0) / ratings.length).toFixed(1)
      : '0.0';
    return {
      id: module.id,
      module: module.name,
      code: module.code,
      programmeName: module.programmeName,
      responses: ratings.length,
      average,
      comments: ratings.filter((rating) => rating.comment).slice(0, 3),
    };
  });

  const overallAverage = lecturerRatings.length
    ? (lecturerRatings.reduce((sum, rating) => sum + rating.rating, 0) / lecturerRatings.length).toFixed(1)
    : '0.0';
  const commented = lecturerRatings.filter((rating) => rating.comment).length;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
        <SectionHeader title="Student Ratings" subtitle={`How your students rate your teaching in ${setup.faculty}`} />

        <View style={s.kpiGrid}>
          <KpiCard label="Modules" value={assignedModules.length} note="assigned" valueColor={LC_ACCENT} />
          <KpiCard label="Responses" value={lecturerRatings.length} note="student ratings" valueColor="#3B6D11" />
          <KpiCard label="Average" value={overallAverage} note="out of 5.0" valueColor={LC_ACCENT} />
          <KpiCard label="Comments" value={commented} note="written feedback" />
        </View>

        <Card>
          <Text style={s.cardTitle}>Ratings per Module</Text>
          {moduleSummaries.map((r, i) => (
            <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{r.module}</Text>
                <Text style={s.rowSub}>{r.code}</Text>
                <Text style={s.rowSub}>{r.programmeName}</Text>
                <Text style={{ fontSize: 18, color: '#BA7517', marginTop: 4 }}>{stars(Number(r.average))}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[s.rowTitle, { fontSize: 22, color: LC_ACCENT }]}>{r.average}</Text>
                <Text style={s.rowSub}>{r.responses} students</Text>
              </View>
            </View>
          ))}
          {moduleSummaries.length === 0 && (
            <Text style={s.emptyState}>No modules assigned yet.</Text>
          )}
        </Card>
        <Card>
          <Text style={s.cardTitle}>Recent Student Comments</Text>
          {moduleSummaries.flatMap((module) =>
            module.comments.map((comment) => ({
              id: comment.id,
              module: module.module,
              text: comment.comment,
              rating: comment.rating,
            }))
          ).slice(0, 6).map((comment, index) => (
            <View key={comment.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{comment.module}</Text>
                <Text style={s.rowSub}>{comment.text}</Text>
              </View>
              <Badge label={`${comment.rating}/5`} type="amber" />
            </View>
          ))}
          {commented === 0 && (
            <Text style={s.emptyState}>Student comments will appear here after ratings are submitted.</Text>
          )}
        </Card>
        <Card style={{ borderLeftWidth: 3, borderLeftColor: LC_ACCENT }}>
          <Text style={s.cardTitle}>Teaching Tips</Text>
          <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>
            Students value <Text style={{ fontWeight: '700', color: '#111' }}>clear learning outcomes</Text> stated at the start and <Text style={{ fontWeight: '700', color: '#111' }}>practical examples</Text> throughout the session.
        </Text>
      </Card>
    </ScrollView>
  );
}
// TAB: Attendance 
function AttendanceTab({ assignedModules }) {
  const [selectedModule, setSelectedModule] = useState(null);
  const [students, setStudents] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const allModules = assignedModules;

  const loadStudents = (module) => {
    setSelectedModule(module);
    const classSize = Number(module.students || 0);
    const sampleStudents = Array.from({ length: classSize }, (_, i) => ({
      id: `${module.code}-${i + 1}`,
      name: `Student ${String(i + 1).padStart(2, '0')}`,
      number: `${module.code}${String(i + 1).padStart(3, '0')}`,
      present: (i % 7 !== 0) && (i % 11 !== 0),
    }));
    setStudents(sampleStudents);
    setLoaded(true);
  };

  const toggle = (id) => setStudents(prev => prev.map(st => st.id === id ? { ...st, present: !st.present } : st));

  const presentCount = students.filter(s => s.present).length;
  const pct = students.length ? Math.round((presentCount / students.length) * 100) : 0;
  const attColor = (p) => p >= 85 ? '#3B6D11' : p >= 70 ? '#BA7517' : '#D85A30';

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Student Attendance" subtitle="Select an assigned module to take attendance" />

      <Card>
        <Text style={s.cardTitle}>Assigned Modules</Text>
        {allModules.length === 0 && (
          <Text style={s.emptyState}>No modules assigned yet.</Text>
        )}
        {allModules.map((mod, i) => (
          <TouchableOpacity
            key={mod.id}
            style={[s.tableRow, i === 0 && s.tableRowFirst, selectedModule?.id === mod.id && { backgroundColor: LC_LIGHT }]}
            onPress={() => loadStudents(mod)}
            activeOpacity={0.85}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{mod.name}</Text>
              <Text style={s.rowSub}>{mod.code} · {mod.students} students</Text>
            </View>
            <View style={[s.radioCircle, selectedModule?.id === mod.id && { borderColor: LC_ACCENT }]}>
              {selectedModule?.id === mod.id && <View style={s.radioDot} />}
            </View>
          </TouchableOpacity>
        ))}
      </Card>

      {loaded && students.length > 0 && (
        <>
          <View style={s.kpiGrid}>
            <KpiCard label="Present" value={presentCount} note="today" valueColor="#3B6D11" />
            <KpiCard label="Absent" value={students.length - presentCount} note="today" valueColor="#D85A30" />
            <KpiCard label="Rate" value={`${pct}%`} note="attendance" valueColor={attColor(pct)} />
            <KpiCard label="Registered" value={students.length} note="total" />
          </View>
          <Card>
            <Text style={s.cardTitle}>Register — {selectedModule?.name} ({selectedModule?.code})</Text>
            <Text style={[s.rowSub, { marginBottom: 10 }]}>Tap to toggle attendance</Text>
            {students.map((st, i) => (
              <TouchableOpacity key={st.id} style={[s.tableRow, i === 0 && s.tableRowFirst, st.present && { backgroundColor: '#F0FDF4' }]}
                onPress={() => toggle(st.id)} activeOpacity={0.8}>
                <View style={[s.attDot, { backgroundColor: st.present ? '#3B6D11' : '#D85A30' }]} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={s.rowTitle}>{st.name}</Text>
                  <Text style={s.rowSub}>{st.number}</Text>
                </View>
                <Badge label={st.present ? 'Present' : 'Absent'} type={st.present ? 'green' : 'coral'} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[st.addModuleBtn, { backgroundColor: '#3B6D11', marginTop: 14 }]}
              onPress={() => Alert.alert('Saved ✓', `Attendance saved: ${presentCount}/${students.length} present.`)}
              activeOpacity={0.85}>
              <Text style={st.addModuleBtnText}>Save Attendance</Text>
            </TouchableOpacity>
          </Card>
        </>
      )}
    </ScrollView>
  );
}
// Inner Dashboard
function InnerDashboard({ setup, reports, onAddReport, onDeleteReport, onEditSetup, onBackToHome, assignedProgrammes, assignedModules }) {
  const [activeTab, setActiveTab] = useState('Classes');

  const renderTab = () => {
    switch (activeTab) {
      case 'Classes': return <ClassesTab setup={setup} assignedProgrammes={assignedProgrammes} />;
      case 'Reports': return <ReportsTab setup={setup} reports={reports} onAddReport={onAddReport} onDeleteReport={onDeleteReport} assignedProgrammes={assignedProgrammes} />;
      case 'Monitoring': return <MonitoringTab setup={setup} assignedProgrammes={assignedProgrammes} reports={reports} />;
      case 'Rating': return <RatingTab setup={setup} assignedModules={assignedModules} />;
      case 'Attendance': return <AttendanceTab assignedModules={assignedModules} />;
      default: return null;
    }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: LC_DARK }]}>
      <StatusBar barStyle="light-content" backgroundColor={LC_DARK} />

      <View style={[s.topBar, { backgroundColor: LC_DARK }]}>
        <TouchableOpacity style={[s.backBtn, { backgroundColor: LC_ACCENT + '33' }]} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={s.backBtnText}>🏠</Text>
        </TouchableOpacity>
        <View style={[s.rolePill, { backgroundColor: LC_ACCENT }]}>
          <Text style={s.rolePillText}>LC</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.topBarTitle}>Lecturer Dashboard</Text>
          <Text style={s.topBarSub}>{setup.faculty} · {setup.lecturerName}</Text>
        </View>
        <TouchableOpacity
          style={[s.facultyChip, { borderColor: LC_ACCENT + '44', backgroundColor: LC_ACCENT + '22' }]}
          onPress={onEditSetup}
          activeOpacity={0.8}
        >
          <Text style={[s.chipText, { color: '#fff' }]}>Edit ✎</Text>
        </TouchableOpacity>
      </View>

      <View style={s.tabBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab}
              style={[s.tabBtn, activeTab === tab && { borderBottomColor: LC_ACCENT, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.75}
            >
              <Text style={[s.tabBtnText, activeTab === tab && { color: LC_ACCENT, fontWeight: '600' }]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={{ flex: 1, backgroundColor: '#F5F5F3' }}>{renderTab()}</View>
    </SafeAreaView>
  );
}
// Root Export
export default function LecturerDashboard({ navigation }) {
  const [setup, setSetup] = useState(null);
  const [showSetup, setShowSetup] = useState(true);
  const { profile, loadingProfile } = useUserProfile();
  const { getReportsByLecturer, addReport, deleteReport, loading: loadingReports } = useReports();
  const { getAssignmentsForLecturer, loading: loadingAssignments } = useAssignments();
  const { loading: loadingRatings } = useRatings();

  const goHome = () => navigation.navigate('Home');
  const lecturerReports = auth.currentUser ? getReportsByLecturer(auth.currentUser.uid) : [];
  const lecturerAssignments = auth.currentUser ? getAssignmentsForLecturer({
    lecturerId: auth.currentUser.uid,
    lecturerName: setup?.lecturerName || profile?.name,
  }) : [];
  const assignedProgrammes = buildProgrammesFromAssignments(lecturerAssignments);
  const assignedModules = assignedProgrammes.flatMap((programme) => programme.modules);

  const handleCompleteSetup = (data) => {
    setSetup(data);
    setShowSetup(false);
    const userId = auth.currentUser?.uid;
    if (userId) {
      saveLecturerData(userId, data);
    }
  };

  const handleAddReport = async (report) => {
    await addReport(report);
  };

  const handleDeleteReport = async (report) => {
    await deleteReport(report.id);
  };

  if (loadingProfile || loadingReports || loadingAssignments || loadingRatings) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: LC_DARK, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={LC_ACCENT} />
        <Text style={{ color: 'rgba(255,255,255,0.4)', marginTop: 12, fontSize: 13 }}>
          {loadingProfile ? 'Loading profile...' : loadingAssignments ? 'Loading modules...' : loadingReports ? 'Loading reports...' : 'Loading ratings...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (showSetup) {
    return (
      <FacultyStep
        profile={profile}
        initialSetup={setup}
        onComplete={handleCompleteSetup}
        onBackToHome={goHome}
      />
    );
  }

  return (
    <InnerDashboard
      setup={setup}
      reports={lecturerReports}
      onAddReport={handleAddReport}
      onDeleteReport={handleDeleteReport}
      onEditSetup={() => setShowSetup(true)}
      onBackToHome={goHome}
      assignedProgrammes={assignedProgrammes}
      assignedModules={assignedModules}
    />
  );
}

// Onboarding styles
const st = StyleSheet.create({
  enrollSafe: { flex: 1, backgroundColor: LC_DARK },
  enrollHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  logoutPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: LC_ACCENT + '33', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  logoutPillArrow: { color: LC_LIGHT, fontSize: 15, fontWeight: '700', marginRight: 4 },
  logoutPillText: { color: LC_LIGHT, fontSize: 13, fontWeight: '600', opacity: 0.85 },
  roleBadge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  roleBadgeText: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  enrollScroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36 },
  enrollTitleBlock: { marginBottom: 20 },
  stepLabel: { color: 'rgba(255,255,255,0.35)', fontSize: 11, fontWeight: '700', letterSpacing: 2, marginBottom: 8, textTransform: 'uppercase' },
  enrollTitle: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginBottom: 6 },
  enrollSub: { color: 'rgba(255,255,255,0.45)', fontSize: 13, lineHeight: 19 },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 12, padding: 14, marginBottom: 16 },
  profileAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profileAvatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  profileName: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  profileEmail: { color: 'rgba(255,255,255,0.45)', fontSize: 11 },
  formCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)', marginBottom: 16 },
  formCardTitle: { fontSize: 13, fontWeight: '700', color: '#111', marginBottom: 18, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 11, color: '#888', fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  fieldInput: { backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 13, color: '#111' },
  selectorBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectorBtnText: { flex: 1, fontSize: 13, color: '#111' },
  selectorArrow: { color: '#888', fontSize: 12, marginLeft: 8 },
  dropdownList: { backgroundColor: '#fff', borderRadius: 10, marginTop: 4, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)', overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 8, elevation: 5, zIndex: 100 },
  dropdownItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.06)' },
  dropdownItemActive: { backgroundColor: LC_LIGHT },
  dropdownItemCode: { fontSize: 12, fontWeight: '700', color: '#333', width: 44 },
  dropdownItemLabel: { flex: 1, fontSize: 11, color: '#666' },
  continueBtn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  continueBtnText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
  addModuleBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 14 },
  addModuleBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  newReportBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginBottom: 14 },
  newReportBtnText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
});

// Shared styles for tabs
const s = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  backBtnText: { fontSize: 18 },
  rolePill: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  rolePillText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  topBarTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  topBarSub: { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 1 },
  facultyChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, gap: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  tabBarWrap: { backgroundColor: '#fff', borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.1)' },
  tabBtn: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderBottomWidth: 2, borderBottomColor: 'transparent', gap: 2 },
  tabBtnText: { fontSize: 11, color: '#aaa' },
  tabContent: { padding: 16, paddingBottom: 40 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#111', marginBottom: 4 },
  sectionSub: { fontSize: 13, color: '#888', lineHeight: 18 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16, marginTop: 4 },
  kpiCard: { flex: 1, minWidth: '44%', backgroundColor: '#F1EFE8', borderRadius: 10, padding: 14 },
  kpiLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  kpiValue: { fontSize: 26, fontWeight: '600', color: '#111', lineHeight: 30 },
  kpiNote: { fontSize: 11, color: '#888', marginTop: 3 },
  card: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)', padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 13, fontWeight: '600', color: '#111', marginBottom: 12 },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.07)', paddingVertical: 11 },
  tableRowFirst: { borderTopWidth: 0 },
  rowTitle: { fontSize: 13, fontWeight: '500', color: '#111', marginBottom: 2 },
  rowSub: { fontSize: 11, color: '#888', marginBottom: 1 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  progressTrack: { height: 6, backgroundColor: '#E8E8E4', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 4 },
  fieldLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5, fontWeight: '600' },
  backLink: { marginBottom: 16 },
  backLinkText: { fontSize: 14, fontWeight: '500' },
  emptyState: { textAlign: 'center', color: '#999', paddingVertical: 20 },
  attDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  radioCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: '#ccc', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: LC_ACCENT },
});
