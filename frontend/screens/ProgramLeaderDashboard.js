import React, { useState, useEffect } from 'react';
import {View, Text, TouchableOpacity, ScrollView, StyleSheet,StatusBar, Alert, TextInput, ActivityIndicator,KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useAssignments } from '../AssignmentsContext';
import { useReports } from '../ReportsContext';
import { useRatings } from '../RatingsContext';

// PL Role Colors 
const PL_ACCENT = '#BA7517';
const PL_LIGHT = '#FAEEDA';
const PL_DARK = '#412402';
// Faculties 
const FACULTIES = ['FICT'];
const FACULTY_NAMES = {
  FICT: 'Faculty of Information and Communication Technology',
  FDI: 'Faculty of Design Innovation',
  FBMG: 'Faculty of Business and Globalization',
  FCMB: 'Faculty of Communication, Media and Broadcasting',
  FABE: 'Faculty of Architecture and the Built Environment',
  FCTH: 'Faculty of Creativity in Tourism and Hospitality',
};
const FACULTY_COLORS = {
  FICT: '#16a34a',
  FDI: '#d97706',
  FBMG: '#2563eb',
  FCMB: '#9333ea',
  FABE: '#0891b2',
  FCTH: '#dc2626',
};
const TABS = ['Courses', 'Reports', 'Monitoring', 'Classes', 'Lectures', 'Rating'];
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
// Faculty Data Storage 
let ALL_FACULTIES = {};
export function addFacultyData(facultyKey, facultyData) {
  ALL_FACULTIES[facultyKey] = facultyData;
}
export function getFaculties() {
  return Object.keys(ALL_FACULTIES);
}
export function getFacultyData(facultyKey) {
  return ALL_FACULTIES[facultyKey];
}

function Badge({ label, type = 'gray' }) {
  const colors = {
    green: { bg: '#EAF3DE', text: '#27500A' },
    amber: { bg: '#FAEEDA', text: '#633806' },
    blue: { bg: '#E6F1FB', text: '#0C447C' },
    coral: { bg: '#FAECE7', text: '#712B13' },
    gray: { bg: '#F1EFE8', text: '#444441' },
    purple: { bg: '#EEEDFE', text: '#3C3489' },
    gold: { bg: '#FAEEDA', text: PL_DARK },
  };
  const c = colors[type] || colors.gray;
  return (
    <View style={[s.badge, { backgroundColor: c.bg }]}>
      <Text style={[s.badgeText, { color: c.text }]}>{label}</Text>
    </View>
  );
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

function FormInput({ label, placeholder, value, onChangeText, multiline, numberOfLines, keyboardType }) {
  return (
    <View style={s.formGroup}>
      <Text style={s.formLabel}>{label}</Text>
      <TextInput
        style={[s.input, multiline && { height: (numberOfLines || 3) * 36, textAlignVertical: 'top' }]}
        placeholder={placeholder}
        placeholderTextColor="#aaa"
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType || 'default'}
      />
    </View>
  );
}

function ProgressRow({ label, pct, color }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontSize: 13, color: '#333', flex: 1, marginRight: 8 }} numberOfLines={1}>{label}</Text>
        <Text style={{ fontSize: 13, fontWeight: '600', color }}>{pct}%</Text>
      </View>
      <View style={s.progressTrack}>
        <View style={[s.progressFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

// STEP 1: Faculty & Personal Info (Only Step)
function FacultyStep({ profile, initialName, onComplete, onBackToHome }) {
  const [plName, setPlName] = useState(initialName || profile?.name || '');
  const faculty = 'FICT';

  useEffect(() => {
    setPlName(initialName || profile?.name || '');
  }, [initialName, profile]);

  const handleContinue = () => {
    if (!plName.trim()) {
      Alert.alert('Name required', 'Please enter your name.');
      return;
    }
    
    // Create faculty data structure
    const facultyData = {
      key: faculty,
      name: FACULTY_NAMES[faculty],
      short: faculty,
      color: FACULTY_COLORS[faculty],
      programmes: [],
      modules: [],
      lectures: [],
      plName: plName.trim(),
      comments: [],
    };

    ALL_FACULTIES[faculty] = facultyData;
    onComplete({ facultyKey: faculty, plName: plName.trim() });
  };

  return (
    <SafeAreaView style={st.enrollSafe}>
      <StatusBar barStyle="light-content" backgroundColor={PL_DARK} />

      <View style={st.enrollHeader}>
        <TouchableOpacity style={st.logoutPill} onPress={onBackToHome} activeOpacity={0.75}>
          <Text style={st.logoutPillArrow}>🏠</Text>
          <Text style={st.logoutPillText}>Home</Text>
        </TouchableOpacity>
        <View style={[st.roleBadge, { backgroundColor: PL_ACCENT }]}>
          <Text style={st.roleBadgeText}>PL</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={st.enrollScroll} keyboardShouldPersistTaps="handled">
          <View style={st.enrollTitleBlock}>
            <Text style={st.stepLabel}>STEP 1 OF 1</Text>
            <Text style={st.enrollTitle}>Program Leader Dashboard</Text>
            <Text style={st.enrollSub}>Enter your details to set up your dashboard</Text>
          </View>

          {profile && (
            <View style={st.profileCard}>
              <View style={[st.profileAvatar, { backgroundColor: PL_ACCENT }]}>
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
                <Text style={{ fontSize: 13, color: '#111' }}>
                  FICT — Faculty of Information and Communication Technology
                </Text>
              </View>
            </View>

            <View style={st.fieldGroup}>
              <Text style={st.fieldLabel}>Your Full Name</Text>
              <TextInput
                style={st.fieldInput}
                placeholder="e.g., Mr Makheka"
                placeholderTextColor="#bbb"
                value={plName}
                onChangeText={setPlName}
              />
            </View>

            <TouchableOpacity style={[st.continueBtn, { backgroundColor: PL_ACCENT }]} onPress={handleContinue} activeOpacity={0.85}>
              <Text style={st.continueBtnText}>Continue to Dashboard →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
// Courses Tab
function CoursesTab({ faculty }) {
  const { lecturers, getAssignmentsByFaculty, saveAssignment, deleteAssignment, loading } = useAssignments();
  const [programmeName, setProgrammeName] = useState('');
  const [courseName, setCourseName] = useState('');
  const [courseCode, setCourseCode] = useState('');
  const [registeredStudents, setRegisteredStudents] = useState('');
  const [selectedLecturerId, setSelectedLecturerId] = useState('');
  const [editingAssignmentId, setEditingAssignmentId] = useState(null);
  const [showLecturerPicker, setShowLecturerPicker] = useState(false);

  const facultyAssignments = getAssignmentsByFaculty(faculty.key);
  const selectedLecturer = lecturers.find((lecturer) => lecturer.id === selectedLecturerId);

  const resetForm = () => {
    setProgrammeName('');
    setCourseName('');
    setCourseCode('');
    setRegisteredStudents('');
    setSelectedLecturerId('');
    setEditingAssignmentId(null);
    setShowLecturerPicker(false);
  };

  const beginEdit = (assignment) => {
    setProgrammeName(assignment.programmeName || '');
    setCourseName(assignment.courseName || '');
    setCourseCode(assignment.courseCode || '');
    setRegisteredStudents(String(assignment.registeredStudents || ''));
    setSelectedLecturerId(assignment.lecturerId || '');
    setEditingAssignmentId(assignment.id);
    setShowLecturerPicker(false);
  };

  const handleDeleteAssignment = (assignment) => {
    Alert.alert(
      'Delete assignment',
      `Remove ${assignment.courseCode} from ${assignment.programmeName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAssignment(assignment.id);
              if (editingAssignmentId === assignment.id) {
                resetForm();
              }
              Alert.alert('Deleted', `${assignment.courseCode} was removed successfully.`);
            } catch (error) {
              Alert.alert('Delete failed', error.message || 'We could not remove the assignment.');
            }
          },
        },
      ]
    );
  };

  const handleSaveModule = async () => {
    if (!programmeName.trim() || !courseName.trim() || !courseCode.trim()) {
      Alert.alert('Missing fields', 'Programme, course name and course code are required.');
      return;
    }
    if (!registeredStudents.trim()) {
      Alert.alert('Missing fields', 'Please enter the number of registered students.');
      return;
    }
    if (Number.isNaN(parseInt(registeredStudents, 10)) || parseInt(registeredStudents, 10) <= 0) {
      Alert.alert('Invalid number', 'Registered students must be a number greater than zero.');
      return;
    }
    if (!selectedLecturer) {
      Alert.alert('Lecturer required', 'Please assign the module to a lecturer.');
      return;
    }

    try {
      await saveAssignment({
        facultyKey: faculty.key,
        facultyName: faculty.name,
        programmeName: programmeName.trim(),
        courseName: courseName.trim(),
        courseCode: courseCode.trim().toUpperCase(),
        registeredStudents: parseInt(registeredStudents, 10),
        lecturerId: selectedLecturer.id,
        lecturerName: selectedLecturer.name || selectedLecturer.email || 'Unnamed Lecturer',
        lecturerEmail: selectedLecturer.email || '',
        status: 'assigned',
      }, editingAssignmentId);

      Alert.alert(
        'Saved',
        editingAssignmentId
          ? `Module reassigned to ${selectedLecturer.name || selectedLecturer.email}.`
          : `Module assigned to ${selectedLecturer.name || selectedLecturer.email}.`
      );
      resetForm();
    } catch (error) {
      Alert.alert('Save failed', error.message || 'We could not save the module assignment. Please try again.');
    }
  };

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader 
        title="Courses & Assignment" 
        subtitle={`${faculty.name} — add modules and assign them to lecturers.`} 
      />
      
      <Card>
        <Text style={s.cardTitle}>{editingAssignmentId ? 'Reassign module' : 'Add and assign a module'}</Text>
        <FormInput label="Programme / class" placeholder="e.g., BSc Software Engineering year 2" value={programmeName} onChangeText={setProgrammeName} />
        <FormInput label="Course name" placeholder="e.g., Mobile Device Programming" value={courseName} onChangeText={setCourseName} />
        <FormInput label="Course code" placeholder="e.g., BIMP2210" value={courseCode} onChangeText={setCourseCode} />
        <FormInput label="Registered students" placeholder="e.g., 42" value={registeredStudents} onChangeText={setRegisteredStudents} keyboardType="numeric" />

        <View style={s.formGroup}>
          <Text style={s.formLabel}>Assign lecturer</Text>
          <TouchableOpacity
            style={s.input}
            onPress={() => setShowLecturerPicker((value) => !value)}
            activeOpacity={0.8}
          >
            <Text style={{ color: selectedLecturer ? '#111' : '#aaa' }}>
              {selectedLecturer ? `${selectedLecturer.name || selectedLecturer.email}` : 'Select a lecturer'}
            </Text>
          </TouchableOpacity>
          {showLecturerPicker && (
            <View style={s.dropdownList}>
              {lecturers.map((lecturer) => (
                <TouchableOpacity
                  key={lecturer.id}
                  style={[s.dropdownItem, lecturer.id === selectedLecturerId && s.dropdownItemActive]}
                  onPress={() => {
                    setSelectedLecturerId(lecturer.id);
                    setShowLecturerPicker(false);
                  }}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.rowTitle}>{lecturer.name || 'Unnamed Lecturer'}</Text>
                    <Text style={s.rowSub}>{lecturer.email}</Text>
                  </View>
                  {lecturer.id === selectedLecturerId && <Text style={{ color: PL_ACCENT, fontSize: 13 }}>✓</Text>}
                </TouchableOpacity>
              ))}
              {lecturers.length === 0 && (
                <Text style={s.emptyText}>No lecturer accounts found yet.</Text>
              )}
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={[s.btnPrimary, { backgroundColor: PL_ACCENT, flex: 1 }]} onPress={handleSaveModule}>
            <Text style={s.btnPrimaryText}>{editingAssignmentId ? 'Save Reassignment' : 'Add Module'}</Text>
          </TouchableOpacity>
          {editingAssignmentId ? (
            <TouchableOpacity style={[s.btnGhost, { flex: 1 }]} onPress={resetForm}>
              <Text style={s.btnGhostText}>Cancel Edit</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {loading && facultyAssignments.length === 0 ? (
          <Text style={[s.rowSub, { marginTop: 12 }]}>Loading assignments...</Text>
        ) : null}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Current module assignments</Text>
        {facultyAssignments.map((assignment, i) => (
          <View
            key={assignment.id}
            style={[s.tableRow, i === 0 && s.tableRowFirst]}
          >
            <TouchableOpacity onPress={() => beginEdit(assignment)} activeOpacity={0.8} style={{ flex: 1 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.rowTitle}>{assignment.courseName}</Text>
                <Text style={s.rowSub}>
                  {assignment.courseCode} · {assignment.programmeName}
                </Text>
                <Text style={s.rowSub}>
                  Lecturer: {assignment.lecturerName} · {assignment.registeredStudents} students
                </Text>
              </View>
            </TouchableOpacity>
            <View style={{ alignItems: 'flex-end', gap: 8, marginLeft: 12 }}>
              <Badge label="Assigned" type="green" />
              <TouchableOpacity
                style={[s.btnGhost, { borderColor: '#E1B5AA', backgroundColor: '#FAECE7', paddingVertical: 8, minWidth: 88 }]}
                onPress={() => handleDeleteAssignment(assignment)}
                activeOpacity={0.8}
              >
                <Text style={[s.btnGhostText, { color: '#7A2312' }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
        {facultyAssignments.length === 0 && !loading && (
          <Text style={s.emptyText}>No modules assigned yet. Use the form above to create the first one.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Reports Tab 
function ReportsTab({ faculty }) {
  const [selectedReport, setSelectedReport] = useState(null);
  const { getReportsByFaculty, loading } = useReports();

  const facultyReports = getReportsByFaculty(faculty.key);
  const reviewedReports = facultyReports.filter((report) => report.feedback);
  const pendingPrlReview = facultyReports.length - reviewedReports.length;

  if (selectedReport) {
    const registeredStudents = selectedReport.studentsRegistered || 0;
    const attendanceRate = registeredStudents
      ? Math.round((selectedReport.studentsPresent / registeredStudents) * 100)
      : 0;

    return (
      <ScrollView contentContainerStyle={s.tabContent}>
        <TouchableOpacity style={s.backLink} onPress={() => setSelectedReport(null)}>
          <Text style={[s.backLinkText, { color: PL_ACCENT }]}>{'<-'} Back to reports</Text>
        </TouchableOpacity>

        <SectionHeader
          title="PRL Report Detail"
          subtitle={`Reviewed lecture report for ${faculty.short}`}
        />

        <Card>
          <Text style={s.cardTitle}>Lecture report summary</Text>
          {[
            ['Faculty', selectedReport.faculty],
            ['Class', selectedReport.className || selectedReport.programme],
            ['Course', `${selectedReport.courseName} (${selectedReport.courseCode})`],
            ['Lecturer', selectedReport.lecturerName],
            ['Week', `Week ${selectedReport.week}`],
            ['Date', selectedReport.date],
            ['Venue', selectedReport.venue],
            ['Time', selectedReport.scheduledTime],
          ].map(([label, value], index) => (
            <View key={label} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
              <Text style={[s.rowSub, { width: 100 }]}>{label}</Text>
              <Text style={[s.rowTitle, { flex: 1, fontWeight: '400' }]}>{value || 'Not provided'}</Text>
            </View>
          ))}
        </Card>

        <Card>
          <Text style={s.cardTitle}>Attendance</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <KpiCard label="Present" value={selectedReport.studentsPresent} note="students" valueColor="#3B6D11" />
            <KpiCard label="Registered" value={registeredStudents} note="students" />
            <KpiCard label="Rate" value={`${attendanceRate}%`} note="attendance" valueColor={attendanceRate >= 80 ? '#3B6D11' : '#BA7517'} />
          </View>
        </Card>

        <Card>
          <Text style={s.cardTitle}>Lecture content</Text>
          {[
            ['Topic taught', selectedReport.topicTaught],
            ['Learning outcomes', selectedReport.learningOutcomes],
            ['Lecturer recommendations', selectedReport.recommendations],
          ].map(([label, value]) => (
            <View key={label} style={s.formGroup}>
              <Text style={s.formLabel}>{label}</Text>
              <Text style={[s.input, { paddingVertical: 12 }]}>{value || 'Not provided'}</Text>
            </View>
          ))}
        </Card>

        <Card style={{ borderLeftWidth: 3, borderLeftColor: PL_ACCENT }}>
          <Text style={s.cardTitle}>PRL feedback</Text>
          <Text style={{ fontSize: 13, color: '#333', lineHeight: 20 }}>{selectedReport.feedback}</Text>
          <Text style={[s.rowSub, { marginTop: 10 }]}>
            Reviewed on {selectedReport.feedbackDate ? new Date(selectedReport.feedbackDate).toLocaleDateString() : 'recently'}
          </Text>
        </Card>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader 
        title="Faculty Reports" 
        subtitle={`PRL-reviewed lecture reports for ${faculty.short}.`} 
      />

      <View style={s.kpiGrid}>
        <KpiCard label="Submitted" value={facultyReports.length} note="all lecturer reports" valueColor={PL_ACCENT} />
        <KpiCard label="Reviewed" value={reviewedReports.length} note="from PRL" valueColor="#3B6D11" />
        <KpiCard label="Awaiting PRL" value={pendingPrlReview} note="not yet reviewed" valueColor={pendingPrlReview > 0 ? '#BA7517' : '#3B6D11'} />
      </View>
      
      <Card>
        <Text style={s.cardTitle}>Reports received from PRL</Text>
        {loading && reviewedReports.length === 0 && (
          <Text style={s.emptyText}>Loading reports...</Text>
        )}
        {reviewedReports.map((r, i) => (
          <TouchableOpacity 
            key={r.id} 
            style={[s.tableRow, i === 0 && s.tableRowFirst]}
            onPress={() => setSelectedReport(r)}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{r.courseName}</Text>
              <Text style={s.rowSub}>{r.courseCode} · Week {r.week} · {r.date}</Text>
              <Text style={s.rowSub}>{r.lecturerName}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={`${r.studentsPresent}/${r.studentsRegistered}`} type={(r.studentsRegistered ? r.studentsPresent / r.studentsRegistered : 0) >= 0.8 ? 'green' : 'amber'} />
              <Badge label="Reviewed by PRL" type="green" />
            </View>
          </TouchableOpacity>
        ))}
        {reviewedReports.length === 0 && !loading && (
          <Text style={s.emptyText}>No PRL-reviewed reports available yet.</Text>
        )}
      </Card>

      <Card style={{ borderLeftWidth: 3, borderLeftColor: PL_ACCENT }}>
        <Text style={s.cardTitle}>Assignment alignment</Text>
        <Text style={{ fontSize: 13, color: '#555', lineHeight: 20 }}>
          This view shows the lecturer report together with the PRL review so the Program Leader can monitor the reporting chain required in the brief.
        </Text>
      </Card>
    </ScrollView>
  );
}
// Monitoring Tab
function MonitoringTab({ faculty }) {
  const { getAssignmentsByFaculty } = useAssignments();
  const { getReportsByFaculty } = useReports();
  const activeModules = getAssignmentsByFaculty(faculty.key);
  const facultyReports = getReportsByFaculty(faculty.key);
  const moduleSummaries = activeModules.map((module) => {
    const reports = facultyReports.filter((report) => report.courseCode === module.courseCode);
    const averageAttendance = reports.length
      ? Math.round(reports.reduce((sum, report) => {
        const registered = Number(report.studentsRegistered || module.registeredStudents || 0);
        if (!registered) {
          return sum;
        }
        return sum + ((Number(report.studentsPresent || 0) / registered) * 100);
      }, 0) / reports.length)
      : 0;

    return {
      id: module.id,
      courseName: module.courseName,
      courseCode: module.courseCode,
      reports: reports.length,
      averageAttendance,
      reviewed: reports.filter((report) => Boolean(report.feedback)).length,
    };
  });

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader 
        title="Faculty Monitoring" 
        subtitle={`Attendance & compliance — ${faculty.short}.`} 
      />
      
      <Card>
        <Text style={s.cardTitle}>Attendance by module</Text>
        {moduleSummaries.map((module) => (
          <ProgressRow 
            key={module.id} 
            label={`${module.courseName} (${module.courseCode})`} 
            pct={module.averageAttendance}
            color={module.averageAttendance >= 80 ? '#3B6D11' : module.averageAttendance >= 60 ? '#BA7517' : '#B42318'}
          />
        ))}
        {activeModules.length === 0 && (
          <Text style={s.emptyText}>No assigned modules available for monitoring yet.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Report compliance by module</Text>
        {moduleSummaries.map((module, index) => (
          <View key={module.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{module.courseName}</Text>
              <Text style={s.rowSub}>
                {module.reports} report{module.reports !== 1 ? 's' : ''} submitted · {module.reviewed} reviewed by PRL
              </Text>
            </View>
            <Badge
              label={module.reports === 0 ? 'Awaiting first report' : `${module.reviewed}/${module.reports} reviewed`}
              type={module.reports === 0 ? 'gray' : module.reviewed === module.reports ? 'green' : 'amber'}
            />
          </View>
        ))}
        {moduleSummaries.length === 0 && (
          <Text style={s.emptyText}>Compliance data will appear after modules and lecture reports exist.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Classes Tab 
function ClassesTab({ faculty }) {
  const { getAssignmentsByFaculty } = useAssignments();
  const activeModules = getAssignmentsByFaculty(faculty.key);
  const groupedByProgramme = activeModules.reduce((acc, module) => {
    const key = module.programmeName || 'Unassigned Programme';
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(module);
    return acc;
  }, {});
  const lecturerSummary = activeModules.reduce((acc, module) => {
    const key = module.lecturerName || 'Unassigned Lecturer';
    if (!acc[key]) {
      acc[key] = { lecturerName: key, modules: 0, students: 0 };
    }
    acc[key].modules += 1;
    acc[key].students += Number(module.registeredStudents || 0);
    return acc;
  }, {});
  const programmeNames = Object.keys(groupedByProgramme);
  const totalLecturers = Object.keys(lecturerSummary).length;
  const totalStudents = activeModules.reduce((sum, module) => sum + Number(module.registeredStudents || 0), 0);

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader 
        title="Classes" 
        subtitle={`Structured class allocation for ${faculty.short}.`} 
      />

      <View style={s.kpiGrid}>
        <KpiCard label="Modules" value={activeModules.length} note="assigned classes" valueColor={PL_ACCENT} />
        <KpiCard label="Programmes" value={programmeNames.length} note="class groups" />
        <KpiCard label="Lecturers" value={totalLecturers} note="with allocations" valueColor="#3B6D11" />
        <KpiCard label="Students" value={totalStudents} note="registered total" />
      </View>
      
      <Card>
        <Text style={s.cardTitle}>Classes by programme</Text>
        {programmeNames.map((programmeName, groupIndex) => (
          <View key={programmeName} style={[s.programmeBlock, groupIndex === 0 && { marginTop: 0 }]}>
            <View style={s.programmeHeader}>
              <Text style={s.programmeTitle}>{programmeName}</Text>
              <Badge label={`${groupedByProgramme[programmeName].length} module${groupedByProgramme[programmeName].length !== 1 ? 's' : ''}`} type="blue" />
            </View>
            {groupedByProgramme[programmeName].map((module, moduleIndex) => (
              <View key={module.id} style={[s.tableRow, moduleIndex === 0 && s.tableRowFirst]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{module.courseName}</Text>
                  <Text style={s.rowSub}>{module.courseCode}</Text>
                  <Text style={s.rowSub}>Lecturer: {module.lecturerName}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Badge label={`${module.registeredStudents || 0} students`} type="green" />
                  <Badge label="Assigned" type="purple" />
                </View>
              </View>
            ))}
          </View>
        ))}
        {activeModules.length === 0 && (
          <Text style={s.emptyText}>No active classes yet. Add and assign modules in the Courses tab first.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Lecturer allocation</Text>
        {Object.values(lecturerSummary).map((entry, index) => (
          <View key={entry.lecturerName} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{entry.lecturerName}</Text>
              <Text style={s.rowSub}>{entry.modules} module{entry.modules !== 1 ? 's' : ''} assigned</Text>
            </View>
            <Badge label={`${entry.students} students`} type="amber" />
          </View>
        ))}
        {activeModules.length === 0 && (
          <Text style={s.emptyText}>Lecturer allocation will appear here after assignments are created.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Lectures Tab
function LecturesTab({ faculty }) {
  const { getReportsByFaculty } = useReports();
  const lectures = getReportsByFaculty(faculty.key);
  const classes = new Set(lectures.map((lecture) => lecture.className || lecture.programme).filter(Boolean)).size;
  const lecturers = new Set(lectures.map((lecture) => lecture.lecturerName).filter(Boolean)).size;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader 
        title="Lectures" 
        subtitle={`Lecture records submitted in ${faculty.short}.`} 
      />

      <View style={s.kpiGrid}>
        <KpiCard label="Lectures" value={lectures.length} note="submitted reports" valueColor={PL_ACCENT} />
        <KpiCard label="Classes" value={classes} note="with lectures" />
        <KpiCard label="Lecturers" value={lecturers} note="teaching staff" valueColor="#3B6D11" />
        <KpiCard label="Reviewed" value={lectures.filter((lecture) => lecture.feedback).length} note="PRL feedback added" />
      </View>

      <Card>
        <Text style={s.cardTitle}>All Lectures</Text>
        {lectures.map((l, i) => (
          <View key={i} style={[s.tableRow, i === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{l.courseName}</Text>
              <Text style={s.rowSub}>{l.courseCode} · {l.className || l.programme}</Text>
              <Text style={s.rowSub}>{l.date} · {l.scheduledTime || 'Time not set'} · {l.venue || 'Venue not set'}</Text>
              <Text style={s.rowSub}>Lecturer: {l.lecturerName}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={`Week ${l.week || '-'}`} type="blue" />
              <Badge label={l.feedback ? 'Reviewed' : 'Submitted'} type={l.feedback ? 'green' : 'amber'} />
            </View>
          </View>
        ))}
        {lectures.length === 0 && (
          <Text style={s.emptyText}>No lectures submitted yet.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Rating Tab
function RatingTab({ faculty }) {
  const { getRatingsByFaculty } = useRatings();
  const facultyRatings = getRatingsByFaculty(faculty.key);

  const lecturerSummaries = Object.values(facultyRatings.reduce((acc, rating) => {
    const key = rating.lecturerId || rating.lecturerName;
    if (!acc[key]) {
      acc[key] = { id: key, lecturerName: rating.lecturerName, responses: 0, totalRating: 0, modules: new Set() };
    }
    acc[key].responses += 1;
    acc[key].totalRating += rating.rating;
    acc[key].modules.add(rating.courseCode);
    return acc;
  }, {})).map((entry) => ({
    ...entry,
    modules: Array.from(entry.modules),
    average: entry.responses ? (entry.totalRating / entry.responses).toFixed(1) : '0.0',
  })).sort((left, right) => Number(right.average) - Number(left.average));

  const programmeSummaries = Object.values(facultyRatings.reduce((acc, rating) => {
    const key = rating.className || 'Unassigned Class';
    if (!acc[key]) {
      acc[key] = { name: key, responses: 0, totalRating: 0 };
    }
    acc[key].responses += 1;
    acc[key].totalRating += rating.rating;
    return acc;
  }, {})).map((entry) => ({
    ...entry,
    average: entry.responses ? (entry.totalRating / entry.responses).toFixed(1) : '0.0',
  })).sort((left, right) => Number(right.average) - Number(left.average));

  const moduleSummaries = Object.values(facultyRatings.reduce((acc, rating) => {
    const key = rating.moduleId;
    if (!acc[key]) {
      acc[key] = {
        id: key,
        courseName: rating.courseName,
        courseCode: rating.courseCode,
        responses: 0,
        totalRating: 0,
      };
    }
    acc[key].responses += 1;
    acc[key].totalRating += rating.rating;
    return acc;
  }, {})).map((entry) => ({
    ...entry,
    average: entry.responses ? (entry.totalRating / entry.responses).toFixed(1) : '0.0',
  })).sort((left, right) => Number(right.average) - Number(left.average));

  const overallAverage = facultyRatings.length
    ? (facultyRatings.reduce((sum, rating) => sum + rating.rating, 0) / facultyRatings.length).toFixed(1)
    : '0.0';
  const lowModules = moduleSummaries.filter((module) => Number(module.average) < 3.5).length;

  return (
    <ScrollView contentContainerStyle={s.tabContent}>
      <SectionHeader
        title="Faculty Ratings"
        subtitle={`Student rating overview for ${faculty.short}`}
      />

      <View style={s.kpiGrid}>
        <KpiCard label="Average" value={overallAverage} note="faculty score" valueColor={PL_ACCENT} />
        <KpiCard label="Responses" value={facultyRatings.length} note="submitted ratings" valueColor="#3B6D11" />
        <KpiCard label="Lecturers" value={lecturerSummaries.length} note="rated staff" />
        <KpiCard label="Needs review" value={lowModules} note="modules below 3.5" valueColor={lowModules > 0 ? '#D85A30' : '#3B6D11'} />
      </View>

      <Card>
        <Text style={s.cardTitle}>Lecturer performance</Text>
        {lecturerSummaries.map((lecturer, index) => (
          <View key={lecturer.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{lecturer.lecturerName}</Text>
              <Text style={s.rowSub}>{lecturer.modules.length} module{lecturer.modules.length !== 1 ? 's' : ''} rated</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={[s.rowTitle, { fontSize: 20, color: Number(lecturer.average) < 3.5 ? '#D85A30' : PL_ACCENT }]}>{lecturer.average}</Text>
              <Text style={s.rowSub}>{lecturer.responses} responses</Text>
            </View>
          </View>
        ))}
        {lecturerSummaries.length === 0 && (
          <Text style={s.emptyText}>No ratings submitted yet.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Programme overview</Text>
        {programmeSummaries.map((programme, index) => (
          <View key={programme.name} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{programme.name}</Text>
              <Text style={s.rowSub}>{programme.responses} rating response{programme.responses !== 1 ? 's' : ''}</Text>
            </View>
            <Badge label={`${programme.average}/5`} type={Number(programme.average) >= 4 ? 'green' : Number(programme.average) >= 3.5 ? 'amber' : 'coral'} />
          </View>
        ))}
        {programmeSummaries.length === 0 && (
          <Text style={s.emptyText}>Programme summaries will appear here after students submit ratings.</Text>
        )}
      </Card>

      <Card>
        <Text style={s.cardTitle}>Module watchlist</Text>
        {moduleSummaries.slice(0, 6).map((module, index) => (
          <View key={module.id} style={[s.tableRow, index === 0 && s.tableRowFirst]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{module.courseName}</Text>
              <Text style={s.rowSub}>{module.courseCode}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={`${module.average}/5`} type={Number(module.average) >= 4 ? 'green' : Number(module.average) >= 3.5 ? 'amber' : 'coral'} />
              <Text style={s.rowSub}>{module.responses} responses</Text>
            </View>
          </View>
        ))}
        {moduleSummaries.length === 0 && (
          <Text style={s.emptyText}>No module ratings available yet.</Text>
        )}
      </Card>
    </ScrollView>
  );
}
// Inner Dashboard (with Edit button, no faculty strip)
function InnerDashboard({ faculty, onChangeFaculty, onBackToHome }) {
  const [activeTab, setActiveTab] = useState('Courses');
  const [currentFaculty, setCurrentFaculty] = useState(faculty);

  const updateFaculty = (updatedFaculty) => {
    setCurrentFaculty(updatedFaculty);
    ALL_FACULTIES[updatedFaculty.key] = updatedFaculty;
  };

  const renderTab = () => {
    const p = { faculty: currentFaculty, updateFaculty };
    switch (activeTab) {
      case 'Courses': return <CoursesTab {...p} />;
      case 'Reports': return <ReportsTab {...p} />;
        case 'Monitoring': return <MonitoringTab {...p} />;
        case 'Classes': return <ClassesTab {...p} />;
        case 'Lectures': return <LecturesTab {...p} />;
        case 'Rating': return <RatingTab {...p} />;
        default: return null;
      }
    };

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: PL_DARK }]}>
      <StatusBar barStyle="light-content" backgroundColor={PL_DARK} />

      {/* Top bar with Edit button - no faculty strip below */}
      <View style={[s.topBar, { backgroundColor: PL_DARK }]}>
        <TouchableOpacity
          style={[s.backBtn, { backgroundColor: PL_ACCENT + '33' }]}
          onPress={onBackToHome}
          activeOpacity={0.75}
        >
          <Text style={s.backBtnText}>🏠</Text>
        </TouchableOpacity>

        <View style={[s.rolePill, { backgroundColor: PL_ACCENT }]}>
          <Text style={s.rolePillText}>PL</Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text style={s.topBarTitle}>Program Leader</Text>
          <Text style={s.topBarSub}>LUCT · {currentFaculty.short}</Text>
        </View>

        {/* Edit button - replaces faculty button */}
        <TouchableOpacity
          style={[s.editBtn, { borderColor: PL_ACCENT + '55', backgroundColor: PL_ACCENT + '22' }]}
          onPress={onChangeFaculty}
          activeOpacity={0.8}
        >
          <Text style={[s.editBtnText, { color: '#fff' }]}>Edit ✎</Text>
        </TouchableOpacity>
      </View>

      {/* Faculty strip removed - no Change button line below */}

      <View style={s.tabBarWrap}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8 }}>
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab}
              style={[s.tabBtn, activeTab === tab && { borderBottomColor: PL_ACCENT, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[s.tabBtnText, activeTab === tab && { color: PL_ACCENT, fontWeight: '600' }]}>{tab}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={{ flex: 1, backgroundColor: '#F5F5F3' }}>
        {renderTab()}
      </View>
    </SafeAreaView>
  );
}
// Root Export
export default function ProgramLeaderDashboard({ navigation }) {
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [showSetup, setShowSetup] = useState(true); // Start with setup screen
  const [plName, setPlName] = useState('');
  const { profile, loadingProfile } = useUserProfile();
  const { loading: loadingRatings } = useRatings();

  const handleBackToHome = () => {
    if (navigation && navigation.goBack) {
      navigation.goBack();
    }
  };

  const handleSelectFaculty = ({ facultyKey, plName: nextPlName }) => {
    if (ALL_FACULTIES[facultyKey]) {
      ALL_FACULTIES[facultyKey] = {
        ...ALL_FACULTIES[facultyKey],
        plName: nextPlName,
      };
      setPlName(nextPlName);
      setSelectedFaculty(facultyKey);
      setShowSetup(false); // Go to dashboard after setup
    } else {
      Alert.alert('Error', 'Faculty data not found. Please set up again.');
      setShowSetup(true);
    }
  };

  const handleEdit = () => {
    setShowSetup(true);
  };

  if (loadingProfile || loadingRatings) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: PL_DARK, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={PL_ACCENT} />
        <Text style={{ color: 'rgba(255,255,255,0.4)', marginTop: 12, fontSize: 13 }}>
          {loadingProfile ? 'Loading profile...' : 'Loading ratings...'}
        </Text>
      </SafeAreaView>
    );
  }

  // Show setup screen first
  if (showSetup) {
    return (
      <FacultyStep
        profile={profile}
        initialName={plName || profile?.name}
        onComplete={handleSelectFaculty}
        onBackToHome={handleBackToHome}
      />
    );
  }
  // Dashboard view
  if (selectedFaculty) {
    if (!ALL_FACULTIES[selectedFaculty]) {
      Alert.alert('Error', 'Faculty data not found. Please set up again.');
      setShowSetup(true);
      setSelectedFaculty(null);
      return null;
    }
    return (
      <InnerDashboard
        faculty={ALL_FACULTIES[selectedFaculty]}
        onChangeFaculty={handleEdit}
        onBackToHome={handleBackToHome}
      />
    );
  }
  // Fallback - should not reach here
  return null;
}
// Setup Step Styles
const st = StyleSheet.create({
  enrollSafe: { flex: 1, backgroundColor: PL_DARK },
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
    backgroundColor: PL_ACCENT + '33',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  logoutPillArrow: { color: PL_LIGHT, fontSize: 15, fontWeight: '700', marginRight: 4 },
  logoutPillText: { color: PL_LIGHT, fontSize: 13, fontWeight: '600', opacity: 0.85 },
  roleBadge: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  roleBadgeText: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  enrollScroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 36 },
  enrollTitleBlock: { marginBottom: 20 },
  stepLabel: { color: PL_ACCENT, fontSize: 12, fontWeight: '700', letterSpacing: 1, marginBottom: 8 },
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
  selectorBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectorBtnText: { flex: 1, fontSize: 13, color: '#111' },
  selectorArrow: { color: '#888', fontSize: 12, marginLeft: 8 },
  dropdownList: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginTop: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.1)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    zIndex: 100,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  dropdownItemActive: { backgroundColor: PL_LIGHT },
  dropdownItemCode: { fontSize: 12, fontWeight: '700', color: '#333', width: 44 },
  dropdownItemLabel: { flex: 1, fontSize: 11, color: '#666' },
  continueBtn: { borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  continueBtnText: { color: '#fff', fontSize: 14, fontWeight: '700', letterSpacing: 0.3 },
  backBtn: { backgroundColor: '#666', borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
  backBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  addModuleBtn: { backgroundColor: PL_ACCENT, borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 15 },
  addModuleBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  moduleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F8F6',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  moduleName: { fontSize: 14, fontWeight: '600', color: '#111' },
  moduleCode: { fontSize: 11, color: '#666', marginTop: 2 },
  removeBtn: { backgroundColor: '#FAECE7', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  removeBtnText: { color: '#D85A30', fontSize: 12, fontWeight: '600' },
  levelSelector: { flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 10 },
  levelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#F8F8F6',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  levelBtnActive: { backgroundColor: PL_ACCENT, borderColor: PL_ACCENT },
  levelBtnText: { color: '#666', fontSize: 13, fontWeight: '500' },
  levelBtnTextActive: { color: '#fff', fontWeight: '600' },
});
// Shared Styles 
const s = StyleSheet.create({
  safe: { flex: 1 },
  emptyText: { textAlign: 'center', color: '#999', paddingVertical: 20 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  backBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  backBtnText: { color: '#fff', fontSize: 22, lineHeight: 26 },
  rolePill: { borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  rolePillText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  topBarTitle: { color: '#fff', fontSize: 14, fontWeight: '600' },
  topBarSub: { color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 1 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 6,
  },
  editBtnText: { fontSize: 12, fontWeight: '600' },

  tabBarWrap: { backgroundColor: '#fff', borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.1)' },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabBtnText: { fontSize: 13, color: '#888' },

  tabContent: { padding: 16, paddingBottom: 36 },
  sectionTitle: { fontSize: 18, fontWeight: '600', color: '#111', marginBottom: 4 },
  sectionSub: { fontSize: 13, color: '#888', lineHeight: 18 },

  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16, marginTop: 4 },
  kpiCard: { flex: 1, minWidth: '44%', backgroundColor: '#F1EFE8', borderRadius: 10, padding: 14 },
  kpiLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  kpiValue: { fontSize: 26, fontWeight: '600', color: '#111', lineHeight: 30 },
  kpiNote: { fontSize: 11, color: '#888', marginTop: 3 },

  card: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)', padding: 16, marginBottom: 14 },
  cardTitle: { fontSize: 13, fontWeight: '600', color: '#111', marginBottom: 14 },

  tableRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.07)', paddingVertical: 11 },
  tableRowFirst: { borderTopWidth: 0 },
  rowTitle: { fontSize: 13, fontWeight: '500', color: '#111', marginBottom: 2 },
  rowSub: { fontSize: 11, color: '#888', marginBottom: 1 },
  selectedReport: { backgroundColor: '#FAEEDA', borderRadius: 8 },
  programmeBlock: { marginTop: 14 },
  programmeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  programmeTitle: { fontSize: 14, fontWeight: '700', color: '#111' },

  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '600' },

  formGroup: { marginBottom: 12 },
  formLabel: { fontSize: 11, color: '#888', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 5 },
  input: { backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 8, padding: 10, fontSize: 13, color: '#111' },
  dropdownList: {
    backgroundColor: '#fff',
    borderRadius: 10,
    marginTop: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(0,0,0,0.1)',
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  dropdownItemActive: { backgroundColor: PL_LIGHT },

  btnPrimary: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center' },
  btnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  btnGhost: { borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.15)', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  btnGhostText: { color: '#555', fontSize: 13 },
  backLink: { marginBottom: 16 },
  backLinkText: { fontSize: 14, fontWeight: '500' },

  progressTrack: { height: 6, backgroundColor: '#D3D1C7', borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: 6, borderRadius: 4 },
});
