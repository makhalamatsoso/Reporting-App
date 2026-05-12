import React, { useState, useEffect } from 'react';
import {View, Text, TouchableOpacity, ScrollView, StyleSheet,StatusBar, Alert, TextInput, ActivityIndicator,KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useReports } from '../ReportsContext';
import { useRatings } from '../RatingsContext';
import { useAssignments } from '../AssignmentsContext';

// Theme 
const PRL_ACCENT = '#7F77DD';
const PRL_LIGHT = '#EEEDFE';
const PRL_DARK = '#26215C';

// Faculty Options - ONLY FICT
const FACULTY_OPTIONS = [
  { key: 'FICT', label: 'Faculty of Information and Communication Technology' },
];

const TABS = ['Courses', 'Reports', 'Monitoring', 'Classes', 'Rating'];
// Firebase profile hook for real-time user data 
function useUserProfile() {
  const [profile, setProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setLoadingProfile(false);
      return;
    }
    const getInitials = (name) => {
      if (!name) return '??';
      const parts = name.trim().split(' ').filter(Boolean);
      if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    };
    getDoc(doc(db, 'users', currentUser.uid))
      .then((snap) => {
        const name = snap.exists()
          ? snap.data().name || currentUser.email
          : currentUser.displayName || currentUser.email;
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
// Faculty Data
let ALL_FACULTIES = {};
// Function to get faculty data 
export function getFacultyData(facultyKey) {
  return ALL_FACULTIES[facultyKey];
}

function buildFacultyStreamData({ facultyKey, assignments, reports }) {
  const facultyAssignments = assignments.filter((assignment) => assignment.facultyKey === facultyKey);
  const facultyReports = reports.filter((report) => report.faculty === facultyKey);

  const programmeMap = {};
  facultyAssignments.forEach((assignment) => {
    const name = assignment.programmeName || assignment.className || 'Unassigned Programme';
    if (!programmeMap[name]) {
      programmeMap[name] = {
        id: name,
        name,
        level: 'Active Stream',
      };
    }
  });
  facultyReports.forEach((report) => {
    const name = report.className || report.programme || 'Unassigned Programme';
    if (!programmeMap[name]) {
      programmeMap[name] = {
        id: name,
        name,
        level: 'Live Report Stream',
      };
    }
  });

  const moduleMap = {};
  facultyAssignments.forEach((assignment) => {
    const key = assignment.courseCode || assignment.id;
    if (!moduleMap[key]) {
      moduleMap[key] = {
        id: key,
        name: assignment.courseName,
        code: assignment.courseCode,
        programme: assignment.programmeName || assignment.className || 'Unassigned Programme',
        lecturerName: assignment.lecturerName || 'Unassigned Lecturer',
        reports: 0,
      };
    }
  });
  facultyReports.forEach((report) => {
    const key = report.courseCode || report.id;
    if (!moduleMap[key]) {
      moduleMap[key] = {
        id: key,
        name: report.courseName,
        code: report.courseCode,
        programme: report.className || report.programme || 'Unassigned Programme',
        lecturerName: report.lecturerName || 'Unknown Lecturer',
        reports: 0,
      };
    }
    moduleMap[key].reports += 1;
  });

  const lectures = facultyReports
    .map((report) => ({
      id: report.id,
      title: report.topicTaught || report.courseName,
      module: `${report.courseName} (${report.courseCode})`,
      date: report.date,
      time: report.scheduledTime || 'Time not provided',
      venue: report.venue || 'Venue not provided',
      status: report.feedback ? 'reviewed' : 'submitted',
      lecturerName: report.lecturerName || 'Unknown Lecturer',
      className: report.className || report.programme || 'Unassigned Programme',
      studentsPresent: Number(report.studentsPresent || 0),
      studentsRegistered: Number(report.studentsRegistered || 0),
      attendanceRate: Number(report.studentsRegistered || 0) > 0
        ? Math.round((Number(report.studentsPresent || 0) / Number(report.studentsRegistered || 0)) * 100)
        : 0,
    }))
    .sort((left, right) => {
      const leftDate = `${left.date || ''} ${left.time || ''}`;
      const rightDate = `${right.date || ''} ${right.time || ''}`;
      return rightDate.localeCompare(leftDate);
    });

  return {
    programmes: Object.values(programmeMap).sort((left, right) => left.name.localeCompare(right.name)),
    modules: Object.values(moduleMap).sort((left, right) => (left.code || '').localeCompare(right.code || '')),
    lectures,
  };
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
          <Text style={{ fontSize: 13, fontWeight: '500', color: '#111' }} numberOfLines={1}>
            {label}
          </Text>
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
// STEP 1: Faculty & Personal Info (Only Step)
function FacultyStep({ profile, initialName, onComplete, onBackToHome }) {
  const [lecturerName, setLecturerName] = useState(initialName || profile?.name || '');

  useEffect(() => {
    setLecturerName(initialName || profile?.name || '');
  }, [initialName, profile]);

  const handleContinue = () => {
    if (!lecturerName.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }   
    // Create faculty data structure with sample data
    const facultyData = {
      key: 'FICT',
      label: 'Faculty of Information and Communication Technology',
      short: 'FICT',
      facColor: PRL_ACCENT,
      facLight: PRL_LIGHT,
      facDark: PRL_DARK,
      fmg: 'To be assigned',
      programmes: [
        { id: '1', name: 'BSc Software Engineering', level: 'Degree' },
        { id: '2', name: 'BSc Information Technology', level: 'Degree' },
        { id: '3', name: 'BSc Business Information Technology', level: 'Degree' },
      ],
      modules: [
        { name: 'Web Development', code: 'ICT301', programme: 'BSc Software Engineering' },
        { name: 'Database Systems', code: 'ICT205', programme: 'BSc Software Engineering' },
        { name: 'Programming Fundamentals', code: 'ICT101', programme: 'BSc Information Technology' },
        { name: 'Computer Networks', code: 'ICT208', programme: 'BSc Information Technology' },
        { name: 'E-Commerce', code: 'BIT301', programme: 'BSc Business Information Technology' },
        { name: 'Project Management', code: 'BIT302', programme: 'BSc Business Information Technology' },
      ],
      lectures: [
        { id: '1', title: 'Introduction to Web Development', module: 'Web Development (ICT301)', date: '15 Apr 2026', time: '10:00 AM', venue: 'Room B204', status: 'upcoming' },
        { id: '2', title: 'Database Normalization', module: 'Database Systems (ICT205)', date: '16 Apr 2026', time: '12:00 PM', venue: 'Room C101', status: 'upcoming' },
      ],
      lecturers: [],
      comments: [],
    };

    ALL_FACULTIES['FICT'] = facultyData;
    onComplete({ facultyKey: 'FICT', prlName: lecturerName.trim() });
  };
  return (
    <SafeAreaView style={st.enrollSafe}>
      <StatusBar barStyle="light-content" backgroundColor={PRL_DARK} />

      <View style={st.enrollHeader}>
        <TouchableOpacity style={st.logoutPill} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={st.logoutPillArrow}>🏠</Text>
          <Text style={st.logoutPillText}>Home</Text>
        </TouchableOpacity>
        <View style={[st.roleBadge, { backgroundColor: PRL_ACCENT }]}>
          <Text style={st.roleBadgeText}>PRL</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.enrollScroll} keyboardShouldPersistTaps="handled">
          <View style={st.enrollTitleBlock}>
            <Text style={st.stepLabel}>STEP 1 OF 1</Text>
            <Text style={st.enrollTitle}>Principal Lecturer Dashboard</Text>
            <Text style={st.enrollSub}>Enter your details to set up your dashboard</Text>
          </View>

          {profile && (
            <View style={st.profileCard}>
              <View style={[st.profileAvatar, { backgroundColor: PRL_ACCENT }]}>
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
                placeholder="e.g. Mr Hlabeli"
                placeholderTextColor="#bbb"
                value={lecturerName}
                onChangeText={setLecturerName}
              />
            </View>

            <TouchableOpacity style={[st.continueBtn, { backgroundColor: PRL_ACCENT }]} onPress={handleContinue} activeOpacity={0.85}>
              <Text style={st.continueBtnText}>Continue to Dashboard →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
// Courses Tab
function CoursesTab({ fData }) {
  const { getReportsByFaculty } = useReports();
  const { getAssignmentsByFaculty } = useAssignments();
  const reports = getReportsByFaculty(fData.key);
  const assignments = getAssignmentsByFaculty(fData.key);
  const streamData = buildFacultyStreamData({
    facultyKey: fData.key,
    assignments,
    reports,
  });

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader
        title="Courses & Lectures"
        subtitle={`All courses and lectures in your ${fData.short} stream`}
      />

      {/* Programmes Section */}
      <Card>
        <Text style={s.cardTitle}>Programmes under your stream</Text>
        {streamData.programmes.map((p, i) => (
          <View key={p.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{p.name}</Text>
              <Text style={s.rowSub}>{p.level}</Text>
            </View>
            <Badge label={fData.short} type="purple" />
          </View>
        ))}
        {streamData.programmes.length === 0 && (
          <Text style={s.emptyText}>No programme streams are available yet.</Text>
        )}
      </Card>

      {/* Modules Section */}
      <Card>
        <Text style={s.cardTitle}>Modules under your stream</Text>
        {streamData.modules.map((m, i) => (
          <View key={m.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{m.name}</Text>
              <Text style={s.rowSub}>Lecturer: {m.lecturerName}</Text>
              <Text style={s.rowSub}>
                {m.code} · {m.programme}
              </Text>
            </View>
            <Badge label={`${m.reports} report${m.reports !== 1 ? 's' : ''}`} type={m.reports > 0 ? 'green' : 'gray'} />
          </View>
        ))}
        {streamData.modules.length === 0 && (
          <Text style={s.emptyText}>No modules linked to lecturer reports yet.</Text>
        )}
      </Card>

      {/* Lectures Section */}
      <Card>
        <Text style={s.cardTitle}>Lectures under your stream</Text>
        {streamData.lectures.map((lecture, i) => (
          <View key={lecture.id} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{lecture.title}</Text>
              <Text style={s.rowSub}>
                {lecture.module} · {lecture.date}
              </Text>
              <Text style={s.rowSub}>
                {lecture.time} · {lecture.venue}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={`${lecture.studentsPresent}/${lecture.studentsRegistered || 0}`} type={lecture.attendanceRate >= 80 ? 'green' : 'amber'} />
              <Badge label={lecture.status} type={lecture.status === 'reviewed' ? 'green' : 'blue'} />
            </View>
          </View>
        ))}
        {streamData.lectures.length === 0 && (
          <Text style={s.emptyText}>No lecturer report lectures have been submitted yet.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Reports Tab
function ReportsTab({ fData }) {
  const { getReportsByFaculty, submitFeedback } = useReports();

  const [view, setView] = useState('list');
  const [detail, setDetail] = useState(null);
  const [feedbackText, setFeedbackText] = useState('');

  const reports = getReportsByFaculty(fData.key);
  const reviewed = reports.filter((r) => r.feedback).length;
  const pending = reports.length - reviewed;

  const attPct = (r) => {
    const present = Number(r.studentsPresent ?? r.present ?? 0);
    const registered = Number(r.studentsRegistered ?? r.registered ?? 0);
    return registered > 0 ? Math.round((present / registered) * 100) : 0;
  };
  const attType = (r) => {
    const p = attPct(r);
    return p >= 85 ? 'green' : p >= 70 ? 'amber' : 'coral';
  };
  const openDetail = (r) => {
    setDetail(r);
    setFeedbackText(r.feedback || '');
    setView('detail');
  };
  const closeDetail = () => {
    setView('list');
    setDetail(null);
    setFeedbackText('');
  };

  const handleFeedbackSubmit = async () => {
    if (!feedbackText.trim()) {
      Alert.alert('Empty', 'Please write feedback first.');
      return;
    }
    try {
      await submitFeedback(detail.id, feedbackText);
      Alert.alert('Submitted', 'Feedback saved. The lecturer will see it immediately.');
      closeDetail();
    } catch (error) {
      Alert.alert('Submission failed', error.message || 'We could not save the feedback.');
    }
  };

  if (view === 'detail' && detail) {
    const live = reports.find((r) => r.id === detail.id) || detail;
    const present = Number(live.studentsPresent ?? live.present ?? 0);
    const registered = Number(live.studentsRegistered ?? live.registered ?? 0);
    const pct = registered > 0 ? Math.round((present / registered) * 100) : 0;

    return (
      <ScrollView contentContainerStyle={s.tabContent}>
        <TouchableOpacity onPress={closeDetail} style={s.backLink}>
          <Text style={[s.backLinkText, { color: PRL_ACCENT }]}>‹ Back to reports</Text>
        </TouchableOpacity>

        <SectionHeader title="Report Detail" subtitle={`Week ${live.week} · ${live.date}`} />

        <Card>
          <Text style={s.cardTitle}>Lecture information</Text>
          {[
            ['Faculty', fData.label],
            ['Class', live.className || live.programme],
            ['Course', `${live.courseName} (${live.courseCode})`],
            ['Lecturer', live.lecturerName],
            ['Venue', live.venue],
            ['Time', live.scheduledTime],
            ['Week', `Week ${live.week}`],
            ['Date', live.date],
          ].map(([k, v], i) => (
            <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
              <Text style={[s.rowSub, { width: 100 }]}>{k}</Text>
              <Text style={[s.rowTitle, { flex: 1, fontWeight: '400' }]}>{v}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Text style={s.cardTitle}>Topic & outcomes</Text>
          {[
            ['Topic taught', live.topicTaught],
            ['Learning outcomes', live.learningOutcomes ?? live.outcomes],
            ['Recommendations', live.recommendations],
          ].map(([k, v], i) => (
            <View key={i} style={{ marginBottom: 14 }}>
              <Text style={s.fieldLabel}>{k}</Text>
              <Text style={{ fontSize: 13, color: '#333', lineHeight: 20 }}>{v || 'None provided'}</Text>
            </View>
          ))}
        </Card>

        {live.feedback ? (
          <Card style={{ borderLeftWidth: 3, borderLeftColor: PRL_ACCENT }}>
            <Text style={s.cardTitle}>Your current feedback</Text>
            <Text style={{ fontSize: 13, color: '#333', lineHeight: 20, marginBottom: 6 }}>{live.feedback}</Text>
            <Text style={s.rowSub}>Submitted: {live.feedbackDate || 'Recently'}</Text>
          </Card>
        ) : null}

        <Card>
          <Text style={s.cardTitle}>{live.feedback ? 'Update feedback' : 'Add feedback for lecturer'}</Text>
          <Text style={[s.rowSub, { marginBottom: 12 }]}>Your feedback will be visible to the lecturer immediately.</Text>
          <View style={s.fieldGroup}>
            <Text style={s.fieldLabel}>Feedback</Text>
            <TextInput
              style={[s.fieldInput, { height: 120, textAlignVertical: 'top' }]}
              placeholder="Write your feedback here..."
              placeholderTextColor="#aaa"
              value={feedbackText}
              onChangeText={setFeedbackText}
              multiline
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 4, alignItems: 'stretch' }}>
            <TouchableOpacity
              style={[s.btnPrimary, { flex: 1, backgroundColor: PRL_ACCENT }]}
              onPress={handleFeedbackSubmit}
              activeOpacity={0.85}
            >
              <Text style={s.btnPrimaryText}>Submit feedback</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.btnGhost, { width: 80 }]} onPress={closeDetail} activeOpacity={0.8}>
              <Text style={s.btnGhostText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader
        title="Lecture Reports"
        subtitle={`Reports from lecturers in ${fData.short} — tap to review`}
      />

      <View style={s.kpiGrid}>
        <KpiCard label="Total" value={reports.length} note="reports" valueColor={PRL_ACCENT} />
        <KpiCard label="Reviewed" value={reviewed} note="with feedback" valueColor="#3B6D11" />
        <KpiCard label="Pending" value={pending} note="need feedback" valueColor={pending > 0 ? '#BA7517' : '#3B6D11'} />
        <KpiCard label="Week 8" value={reports.filter((r) => r.week === 8).length} note="this week" />
      </View>

      {pending > 0 && (
        <View style={s.notifBanner}>
          <Text style={s.notifText}>
            📥 {pending} report{pending !== 1 ? 's' : ''} waiting for your feedback
          </Text>
        </View>
      )}

      <Card>
        <Text style={s.cardTitle}>All reports — tap to open & add feedback</Text>
        {reports.length === 0 && (
          <Text style={[s.rowSub, { textAlign: 'center', paddingVertical: 20 }]}>No reports received yet.</Text>
        )}
        {reports.map((r, i) => {
          const present = Number(r.studentsPresent ?? r.present ?? 0);
          const registered = Number(r.studentsRegistered ?? r.registered ?? 0);
          return (
            <TouchableOpacity
              key={r.id}
              style={[s.tableRow, i === 0 && s.tableRowFirst, !r.feedback && { backgroundColor: '#FFFBF0' }]}
              onPress={() => openDetail(r)}
              activeOpacity={0.75}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{r.courseName}</Text>
                <Text style={s.rowSub}>
                  {r.courseCode} · {r.lecturerName}
                </Text>
                <Text style={s.rowSub}>
                  Week {r.week} · {r.date} · {r.venue}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 5 }}>
                <Badge label={`${present}/${registered}`} type={attType(r)} />
                <Badge label={r.feedback ? 'Reviewed ✓' : 'Pending !'} type={r.feedback ? 'green' : 'amber'} />
                <Text style={{ fontSize: 18, color: PRL_ACCENT }}>›</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </Card>

      <Card style={{ borderLeftWidth: 3, borderLeftColor: PRL_ACCENT }}>
        <Text style={s.cardTitle}>Reporting guidelines</Text>
        <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>
          • All lecture reports must be reviewed within <Text style={{ fontWeight: '700', color: '#111' }}>48 hours</Text> of
          submission.
        </Text>
        <Text style={{ fontSize: 12, color: '#666', marginTop: 8 }}>
          • Highlight attendance concerns and provide constructive feedback for low-performing lecturers.
        </Text>
        <Text style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
          • Feedback is shared directly with the lecturer — Faculty Manager receives a summary weekly.
        </Text>
      </Card>
    </ScrollView>
  );
}
// Monitoring Tab
function MonitoringTab({ fData }) {
  const { getReportsByFaculty } = useReports();
  const { getAssignmentsByFaculty } = useAssignments();
  const lectures = buildFacultyStreamData({
    facultyKey: fData.key,
    assignments: getAssignmentsByFaculty(fData.key),
    reports: getReportsByFaculty(fData.key),
  }).lectures;
  const totalLectures = lectures.length;
  const upcomingLectures = lectures.filter((l) => l.status === 'submitted').length;
  const completedLectures = totalLectures - upcomingLectures;
  const avgAttendance = totalLectures
    ? Math.round(lectures.reduce((sum, lecture) => sum + lecture.attendanceRate, 0) / totalLectures)
    : 0;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Monitoring" subtitle={`Lecture & compliance overview for ${fData.short}`} />

      <View style={s.kpiGrid}>
        <KpiCard label="Total Lectures" value={totalLectures} note="this semester" valueColor={PRL_ACCENT} />
        <KpiCard label="Completed" value={completedLectures} note="done" valueColor="#3B6D11" />
        <KpiCard label="Upcoming" value={upcomingLectures} note="scheduled" valueColor="#185FA5" />
        <KpiCard label="Avg Attendance" value={`${avgAttendance}%`} note="overall" />
      </View>

      <Card>
        <Text style={s.cardTitle}>Lecture Schedule</Text>
        {lectures.map((l, i) => (
          <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{l.title}</Text>
              <Text style={s.rowSub}>
                {l.module} · {l.venue}
              </Text>
              <Text style={s.rowSub}>
                {l.date} · {l.time}
              </Text>
            </View>
            <Badge label={l.status} type={l.status === 'reviewed' ? 'green' : 'blue'} />
          </View>
        ))}
        {lectures.length === 0 && (
          <Text style={s.emptyText}>No lectures scheduled yet.</Text>
        )}
      </Card>

      <Card style={{ borderLeftWidth: 3, borderLeftColor: PRL_ACCENT }}>
        <Text style={s.cardTitle}>Attendance policy reminder</Text>
        <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>
          • Students must maintain <Text style={{ fontWeight: '700', color: '#111' }}>80% attendance</Text> during teaching
          weeks.
        </Text>
        <Text style={{ fontSize: 12, color: '#666', marginTop: 8 }}>
          • Lecturers with classes below 75% must submit an action plan to the Faculty Manager within 5 working days.
        </Text>
      </Card>
    </ScrollView>
  );
}
// Classes Tab 
function ClassesTab({ fData }) {
  const { getReportsByFaculty } = useReports();
  const { getAssignmentsByFaculty } = useAssignments();
  const lectures = buildFacultyStreamData({
    facultyKey: fData.key,
    assignments: getAssignmentsByFaculty(fData.key),
    reports: getReportsByFaculty(fData.key),
  }).lectures;
  const total = lectures.length;
  const venues = [...new Set(lectures.map((l) => l.venue))].length;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Classes" subtitle={`All classes currently running in the ${fData.short} stream`} />

      <View style={s.kpiGrid}>
        <KpiCard label="Classes" value={total} note="this semester" valueColor={PRL_ACCENT} />
        <KpiCard label="Venues" value={venues} note="in use" />
      </View>

      <Card>
        <Text style={s.cardTitle}>Class schedule</Text>
        {lectures.map((l, i) => (
          <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{l.title}</Text>
              <Text style={s.rowSub}>
                {l.module} · {l.venue}
              </Text>
              <Text style={s.rowSub}>
                {l.date} · {l.time}
              </Text>
            </View>
            <Badge label={l.status} type={l.status === 'reviewed' ? 'green' : 'blue'} />
          </View>
        ))}
        {lectures.length === 0 && (
          <Text style={s.emptyText}>No classes scheduled.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Venue utilisation</Text>
        {[...new Set(lectures.map((l) => l.venue))].map((venue, i) => {
          const classes = lectures.filter((l) => l.venue === venue);
          return (
            <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{venue}</Text>
                <Text style={s.rowSub}>{classes.map((c) => c.title).join(', ')}</Text>
              </View>
              <Badge label={`${classes.length} class${classes.length !== 1 ? 'es' : ''}`} type="blue" />
            </View>
          );
        })}
      </Card>
    </ScrollView>
  );
}
// Rating Tab
function RatingTab({ fData }) {
  const { getRatingsByFaculty } = useRatings();
  const [selectedLecturer, setSelectedLecturer] = useState(null);
  const facultyRatings = getRatingsByFaculty(fData.key);
  const stars = (r) => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

  const lecturerSummaries = Object.values(facultyRatings.reduce((acc, rating) => {
    const key = rating.lecturerId || rating.lecturerName;
    if (!acc[key]) {
      acc[key] = {
        id: key,
        name: rating.lecturerName,
        modules: new Set(),
        responses: 0,
        totalRating: 0,
        ratings: [],
      };
    }
    acc[key].responses += 1;
    acc[key].totalRating += rating.rating;
    acc[key].modules.add(`${rating.courseCode} ${rating.courseName}`);
    acc[key].ratings.push(rating);
    return acc;
  }, {})).map((entry) => ({
    ...entry,
    average: entry.responses ? (entry.totalRating / entry.responses).toFixed(1) : '0.0',
    modules: Array.from(entry.modules),
  })).sort((left, right) => Number(right.average) - Number(left.average));

  const avg = lecturerSummaries.length > 0
    ? (lecturerSummaries.reduce((sum, lecturer) => sum + Number(lecturer.average), 0) / lecturerSummaries.length).toFixed(1)
    : '0.0';
  const total = facultyRatings.length;
  const topL = lecturerSummaries[0];
  const lowL = lecturerSummaries.filter((lecturer) => Number(lecturer.average) < 3.5).length;

  if (selectedLecturer) {
    const moduleSummaries = Object.values(selectedLecturer.ratings.reduce((acc, rating) => {
      const key = rating.moduleId;
      if (!acc[key]) {
        acc[key] = {
          id: key,
          courseName: rating.courseName,
          courseCode: rating.courseCode,
          comments: [],
          responses: 0,
          totalRating: 0,
        };
      }
      acc[key].responses += 1;
      acc[key].totalRating += rating.rating;
      if (rating.comment) {
        acc[key].comments.push(rating.comment);
      }
      return acc;
    }, {})).map((module) => ({
      ...module,
      average: module.responses ? (module.totalRating / module.responses).toFixed(1) : '0.0',
    }));

    return (
      <ScrollView contentContainerStyle={s.tabContent}>
        <TouchableOpacity onPress={() => setSelectedLecturer(null)} style={s.backLink}>
          <Text style={[s.backLinkText, { color: PRL_ACCENT }]}>{'<-'} Back to ratings</Text>
        </TouchableOpacity>

        <SectionHeader title={selectedLecturer.name} subtitle={`Module ratings in ${fData.short}`} />

        <View style={s.kpiGrid}>
          <KpiCard label="Average" value={selectedLecturer.average} note="out of 5.0" valueColor={PRL_ACCENT} />
          <KpiCard label="Responses" value={selectedLecturer.responses} note="student ratings" valueColor="#3B6D11" />
          <KpiCard label="Modules" value={selectedLecturer.modules.length} note="rated modules" />
        </View>

        <Card>
          <Text style={s.cardTitle}>Module breakdown</Text>
          {moduleSummaries.map((module, index) => (
            <View key={module.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{module.courseName}</Text>
                <Text style={s.rowSub}>{module.courseCode}</Text>
                <Text style={{ fontSize: 16, color: '#BA7517', marginTop: 3 }}>{stars(Number(module.average))}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[s.rowTitle, { fontSize: 20, color: Number(module.average) < 3.5 ? '#D85A30' : PRL_ACCENT }]}>{module.average}</Text>
                <Text style={s.rowSub}>{module.responses} responses</Text>
              </View>
            </View>
          ))}
        </Card>

        <Card>
          <Text style={s.cardTitle}>Student comments</Text>
          {selectedLecturer.ratings.filter((rating) => rating.comment).map((rating, index) => (
            <View key={rating.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{rating.courseName}</Text>
                <Text style={s.rowSub}>{rating.comment}</Text>
              </View>
              <Badge label={`${rating.rating}/5`} type="amber" />
            </View>
          ))}
          {selectedLecturer.ratings.filter((rating) => rating.comment).length === 0 && (
            <Text style={s.emptyText}>No written comments yet.</Text>
          )}
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader title="Rating & Feedback" subtitle={`Student ratings for lecturers in ${fData.short}`} />

      <View style={s.kpiGrid}>
        <KpiCard label="Stream avg" value={avg} note="out of 5.0" valueColor="#3B6D11" />
        <KpiCard label="Responses" value={total} note="total students" valueColor={PRL_ACCENT} />
        <KpiCard label="Top rated" value={topL?.average || 'N/A'} note={topL?.name?.split(' ').slice(-1)[0] || ''} />
        <KpiCard label="Needs review" value={lowL} note="below 3.5" valueColor={lowL > 0 ? '#D85A30' : '#3B6D11'} />
      </View>

      <Card>
        <Text style={s.cardTitle}>Lecturer ratings</Text>
        {lecturerSummaries.map((l, i) => (
            <TouchableOpacity key={l.id} style={[s.tableRow, i === 0 && s.tableRowFirst]} onPress={() => setSelectedLecturer(l)} activeOpacity={0.8}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{l.name}</Text>
                <Text style={s.rowSub}>
                  {l.modules.slice(0, 2).join(' · ')}
                </Text>
                <Text style={{ fontSize: 16, color: '#BA7517', marginTop: 3 }}>{stars(Number(l.average))}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[s.rowTitle, { fontSize: 20, color: Number(l.average) < 3.5 ? '#D85A30' : PRL_ACCENT }]}>{l.average}</Text>
                <Badge
                  label={Number(l.average) >= 4.5 ? 'Excellent' : Number(l.average) >= 3.5 ? 'Good' : 'Review'}
                  type={Number(l.average) >= 4.5 ? 'green' : Number(l.average) >= 3.5 ? 'teal' : 'coral'}
                />
              </View>
            </TouchableOpacity>
          ))}
        {lecturerSummaries.length === 0 && (
          <Text style={s.emptyText}>No student ratings submitted yet.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Inner Dashboard
function InnerDashboard({ faculty, onChangeFaculty, onBackToHome }) {
  const [activeTab, setActiveTab] = useState('Courses');
  const [currentFaculty, setCurrentFaculty] = useState(ALL_FACULTIES[faculty]);

  if (!currentFaculty) {
    return (
      <SafeAreaView style={[s.safe, { backgroundColor: PRL_DARK }]}>
        <StatusBar barStyle="light-content" backgroundColor={PRL_DARK} />
        <View style={[s.topBar, { backgroundColor: PRL_DARK }]}>
          <TouchableOpacity style={[s.backBtn, { backgroundColor: PRL_ACCENT + '33' }]} onPress={onBackToHome} activeOpacity={0.75}>
            <Text style={s.backBtnText}>🏠</Text>
          </TouchableOpacity>
          <View style={[s.rolePill, { backgroundColor: PRL_ACCENT }]}>
            <Text style={s.rolePillText}>PRL</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.topBarTitle}>Principal Lecturer Dashboard</Text>
            <Text style={s.topBarSub}>Loading faculty data...</Text>
          </View>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F5F3' }}>
          <ActivityIndicator size="large" color={PRL_ACCENT} />
          <Text style={{ marginTop: 16, color: '#666' }}>Loading faculty data...</Text>
          <TouchableOpacity
            style={{ marginTop: 20, padding: 12, backgroundColor: PRL_ACCENT, borderRadius: 8 }}
            onPress={onChangeFaculty}
          >
            <Text style={{ color: '#fff' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }
  const TAB_ICONS = {
    Courses: '◈',
    Reports: '◉',
    Monitoring: '▤',
    Classes: '⊞',
    Rating: '★',
  };

  const updateFaculty = (updatedFaculty) => {
    setCurrentFaculty(updatedFaculty);
  };

  const renderTab = () => {
    switch (activeTab) {
      case 'Courses':
        return <CoursesTab fData={currentFaculty} onUpdateFaculty={updateFaculty} />;
      case 'Reports':
        return <ReportsTab fData={currentFaculty} />;
      case 'Monitoring':
        return <MonitoringTab fData={currentFaculty} />;
      case 'Classes':
        return <ClassesTab fData={currentFaculty} />;
      case 'Rating':
        return <RatingTab fData={currentFaculty} />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: PRL_DARK }]}>
      <StatusBar barStyle="light-content" backgroundColor={PRL_DARK} />

      {/* Header designed like Student/Lecturer Dashboard */}
      <View style={[s.topBar, { backgroundColor: PRL_DARK }]}>
        <TouchableOpacity
          style={[s.backBtn, { backgroundColor: PRL_ACCENT + '33' }]}
          onPress={onBackToHome}
          activeOpacity={0.75}
        >
          <Text style={s.backBtnText}>🏠</Text>
        </TouchableOpacity>
        <View style={[s.rolePill, { backgroundColor: PRL_ACCENT }]}>
          <Text style={s.rolePillText}>PRL</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.topBarTitle}>Principal Lecturer Dashboard</Text>
          <Text style={s.topBarSub}>{currentFaculty.short} · {currentFaculty.label}</Text>
        </View>
        <TouchableOpacity
          style={[s.facultyChip, { borderColor: PRL_ACCENT + '44', backgroundColor: PRL_ACCENT + '22' }]}
          onPress={onChangeFaculty}
          activeOpacity={0.8}
        >
          <Text style={[s.chipText, { color: '#fff' }]}>Edit ✎</Text>
        </TouchableOpacity>
      </View>

      <View style={s.tabBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[s.tabBtn, activeTab === tab && { borderBottomColor: PRL_ACCENT, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.75}
            >
              <Text style={[s.tabIcon, activeTab === tab && { color: PRL_ACCENT }]}>{TAB_ICONS[tab]}</Text>
              <Text style={[s.tabBtnText, activeTab === tab && { color: PRL_ACCENT, fontWeight: '600' }]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={{ flex: 1, backgroundColor: '#F5F5F3' }}>{renderTab()}</View>
    </SafeAreaView>
  );
}

// Root Export
export default function PrincipalLecturerDashboard({ navigation }) {
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [showSetup, setShowSetup] = useState(true);
  const [prlName, setPrlName] = useState('');
  const { profile, loadingProfile } = useUserProfile();
  const { loading: loadingRatings } = useRatings();

  const handleBackToHome = () => {
    if (navigation && navigation.goBack) {
      navigation.goBack();
    }
  };

  const handleSelectFaculty = ({ facultyKey, prlName: nextPrlName }) => {
    if (ALL_FACULTIES[facultyKey]) {
      ALL_FACULTIES[facultyKey] = {
        ...ALL_FACULTIES[facultyKey],
        prlName: nextPrlName,
      };
      setPrlName(nextPrlName);
      setSelectedFaculty(facultyKey);
      setShowSetup(false);
    } else {
      Alert.alert('Error', 'Faculty data not found. Please set up again.');
      setShowSetup(true);
    }
  };

  if (loadingProfile || loadingRatings) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: PRL_DARK, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={PRL_ACCENT} />
        <Text style={{ color: 'rgba(255,255,255,0.4)', marginTop: 12, fontSize: 13 }}>
          {loadingProfile ? 'Loading profile...' : 'Loading ratings...'}
        </Text>
      </SafeAreaView>
    );
  }

  if (showSetup) {
    return (
      <FacultyStep
        profile={profile}
        initialName={prlName || profile?.name}
        onComplete={handleSelectFaculty}
        onBackToHome={handleBackToHome}
      />
    );
  }

  if (selectedFaculty) {
    if (!ALL_FACULTIES[selectedFaculty]) {
      Alert.alert('Error', 'Faculty data not found. Please set up again.');
      setShowSetup(true);
      setSelectedFaculty(null);
      return null;
    }
    return (
      <InnerDashboard
        faculty={selectedFaculty}
        onChangeFaculty={() => {
          setShowSetup(true);
        }}
        onBackToHome={handleBackToHome}
      />
    );
  }
  return null;
}
// Styles
const st = StyleSheet.create({
  enrollSafe: { flex: 1, backgroundColor: PRL_DARK },
  enrollHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  logoutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: PRL_ACCENT + '33',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  logoutPillArrow: { color: PRL_LIGHT, fontSize: 15, fontWeight: '700', marginRight: 4 },
  logoutPillText: { color: PRL_LIGHT, fontSize: 13, fontWeight: '600', opacity: 0.85 },
  roleBadge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  roleBadgeText: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  enrollScroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36 },
  enrollTitleBlock: { marginBottom: 20 },
  stepLabel: { color: PRL_ACCENT, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
  enrollTitle: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginBottom: 6 },
  enrollSub: { color: 'rgba(255,255,255,0.45)', fontSize: 13, lineHeight: 19 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  profileAvatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profileAvatarText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  profileName: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 2 },
  profileEmail: { color: 'rgba(255,255,255,0.45)', fontSize: 11 },
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.08)',
    marginBottom: 16,
  },
  formCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111',
    marginBottom: 18,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldGroup: { marginBottom: 14 },
  fieldLabel: {
    fontSize: 11,
    color: '#888',
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  fieldInput: {
    backgroundColor: '#F8F8F6',
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13,
    color: '#111',
  },
  continueBtn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  continueBtnText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
});

const s = StyleSheet.create({
  safe: { flex: 1 },
  emptyText: { textAlign: 'center', color: '#999', paddingVertical: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  backBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  backBtnText: { color: '#fff', fontSize: 22, lineHeight: 26 },
  rolePill: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  rolePillText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  topBarTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  topBarSub: { color: 'rgba(255,255,255,0.65)', fontSize: 11, marginTop: 1 },
  facultyChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, gap: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  tabBarWrap: { backgroundColor: '#fff', borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.1)' },
  tabBtn: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent', alignItems: 'center', gap: 3 },
  tabIcon: { fontSize: 13, color: '#ccc' },
  tabBtnText: { fontSize: 11, color: '#aaa' },
  tabContent: { padding: 16, paddingBottom: 36 },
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
  progressTrack: { height: 6, backgroundColor: '#E8E8E4', borderRadius: 4, overflow: 'hidden', marginTop: 5 },
  progressFill: { height: 6, borderRadius: 4 },
  avatar: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  studentName: { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 2 },
  alertDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  commentRow: { borderLeftWidth: 2.5, paddingLeft: 12 },
  fieldGroup: { marginBottom: 12 },
  fieldLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5, fontWeight: '600' },
  fieldInput: {
    backgroundColor: '#F8F8F6',
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#111',
  },
  btnPrimary: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center' },
  btnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  btnGhost: {
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.15)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGhostText: { color: '#555', fontSize: 13 },
  backLink: { marginBottom: 16 },
  backLinkText: { fontSize: 14, fontWeight: '500' },
  notifBanner: { backgroundColor: '#FFF8E1', borderWidth: 1, borderColor: '#FFD54F', borderRadius: 10, padding: 12, marginBottom: 14 },
  notifText: { fontSize: 13, color: '#7B5800', fontWeight: '500' },
});
