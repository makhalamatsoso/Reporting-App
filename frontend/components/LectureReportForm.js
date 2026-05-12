import React, { useState, useEffect } from 'react';
import { View,Text,TouchableOpacity,ScrollView,StyleSheet,Modal,TextInput,Alert,ActivityIndicator,KeyboardAvoidingView,Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LC_ACCENT = '#185FA5';
const LC_LIGHT = '#E6F1FB';
const LC_DARK = '#042C53';

function LectureReportForm({ visible, onClose, onSubmit, programmes = [], lecturerName, faculty, modules = [] }) {
  const [formData, setFormData] = useState({
    weekOfReporting: '',
    dateOfLecture: new Date().toISOString().split('T')[0],
    studentsPresent: '',
    venue: '',
    scheduledTime: '',
    topicTaught: '',
    learningOutcomes: '',
    recommendations: '',
  });

  const [selectedProgramme, setSelectedProgramme] = useState('');
  const [selectedModule, setSelectedModule] = useState(null);
  const [showProgrammeDropdown, setShowProgrammeDropdown] = useState(false);
  const [showModuleDropdown, setShowModuleDropdown] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const getModuleDetails = () => {
    if (!selectedProgramme || !selectedModule) return null;
    const programme = (programmes || []).find(p => p.name === selectedProgramme);
    if (!programme) return null;
    return (programme.modules || []).find(m => m.id === selectedModule.id);
  };

  const moduleDetails = getModuleDetails();

  useEffect(() => {
    if (!visible) {
      resetForm();
    }
  }, [visible]);

  const resetForm = () => {
    setFormData({
      weekOfReporting: '',
      dateOfLecture: new Date().toISOString().split('T')[0],
      studentsPresent: '',
      venue: '',
      scheduledTime: '',
      topicTaught: '',
      learningOutcomes: '',
      recommendations: '',
    });
    setSelectedProgramme('');
    setSelectedModule(null);
    setShowProgrammeDropdown(false);
    setShowModuleDropdown(false);
  };

  const validateForm = () => {
    if (!selectedProgramme) {
      Alert.alert('Required', 'Please select a programme/class');
      return false;
    }
    if (!selectedModule) {
      Alert.alert('Required', 'Please select a module');
      return false;
    }
    if (!formData.weekOfReporting.trim()) {
      Alert.alert('Required', 'Please enter the week of reporting');
      return false;
    }
    if (Number.isNaN(parseInt(formData.weekOfReporting, 10)) || parseInt(formData.weekOfReporting, 10) <= 0) {
      Alert.alert('Invalid', 'Week of reporting must be a whole number greater than zero');
      return false;
    }
    if (!formData.dateOfLecture.trim()) {
      Alert.alert('Required', 'Please enter the lecture date');
      return false;
    }
    if (!formData.studentsPresent.trim()) {
      Alert.alert('Required', 'Please enter the number of students present');
      return false;
    }
    if (Number.isNaN(parseInt(formData.studentsPresent, 10)) || parseInt(formData.studentsPresent, 10) < 0) {
      Alert.alert('Invalid', 'Students present must be zero or more');
      return false;
    }
    if (moduleDetails && parseInt(formData.studentsPresent) > moduleDetails.students) {
      Alert.alert('Invalid', 'Students present cannot exceed registered students');
      return false;
    }
    if (!formData.venue.trim()) {
      Alert.alert('Required', 'Please enter the venue');
      return false;
    }
    if (!formData.scheduledTime.trim()) {
      Alert.alert('Required', 'Please enter the scheduled time');
      return false;
    }
    if (!formData.topicTaught.trim()) {
      Alert.alert('Required', 'Please enter the topic taught');
      return false;
    }
    if (!formData.learningOutcomes.trim()) {
      Alert.alert('Required', 'Please enter the learning outcomes');
      return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const reportData = {
        faculty: faculty,
        lecturerName: lecturerName,
        className: selectedProgramme.trim(),
        programme: selectedProgramme.trim(),
        courseName: selectedModule.name.trim(),
        courseCode: selectedModule.code.trim().toUpperCase(),
        studentsRegistered: moduleDetails?.students || 0,
        week: parseInt(formData.weekOfReporting, 10),
        date: formData.dateOfLecture,
        studentsPresent: parseInt(formData.studentsPresent, 10),
        venue: formData.venue.trim(),
        scheduledTime: formData.scheduledTime.trim(),
        topicTaught: formData.topicTaught.trim(),
        learningOutcomes: formData.learningOutcomes.trim(),
        recommendations: (formData.recommendations || '').trim(),
        feedback: '',
        feedbackDate: '',
        status: 'submitted',
        timestamp: new Date().toISOString(),
      };

      await onSubmit(reportData);
      onClose();
      Alert.alert('Success', 'Lecture report submitted successfully!');
    } catch (error) {
      Alert.alert('Submission failed', 'We could not save the report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const CustomDropdown = ({ label, value, options, onSelect, visible: isVisible, setVisible, displayKey = 'name' }) => (
    <View style={styles.dropdownContainer}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TouchableOpacity
        style={styles.dropdownButton}
        onPress={() => setVisible(!isVisible)}
        activeOpacity={0.8}
      >
        <Text style={[styles.dropdownButtonText, !value && { color: '#bbb' }]}>
          {value ? (typeof value === 'object' ? value[displayKey] : value) : `Select ${label}`}
        </Text>
        <Text style={styles.dropdownArrow}>{isVisible ? '▲' : '▾'}</Text>
      </TouchableOpacity>
      {isVisible && options.length > 0 && (
        <View style={styles.dropdownList}>
          <ScrollView style={{ maxHeight: 200 }}>
            {options.map((opt, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.dropdownItem}
                onPress={() => {
                  onSelect(opt);
                  setVisible(false);
                }}
              >
                <Text style={styles.dropdownItemText}>
                  {typeof opt === 'object' ? opt[displayKey] : opt}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const programmeOptions = (programmes || []).map(p => p.name);
  
  const getModuleOptions = () => {
    const programme = (programmes || []).find(p => p.name === selectedProgramme);
    return programme?.modules || [];
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView style={styles.container}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text style={styles.title}>Lecture Report Form</Text>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.formCard}>
              <View style={styles.infoSection}>
                <Text style={styles.infoTitle}>Lecturer Information</Text>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Name:</Text>
                  <Text style={styles.infoValue}>{lecturerName || 'Not set'}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Faculty:</Text>
                  <Text style={styles.infoValue}>{faculty || 'Not set'}</Text>
                </View>
              </View>

              <CustomDropdown
                label="Programme / Class"
                value={selectedProgramme}
                options={programmeOptions}
                onSelect={(prog) => {
                  setSelectedProgramme(prog);
                  setSelectedModule(null);
                }}
                visible={showProgrammeDropdown}
                setVisible={setShowProgrammeDropdown}
              />

              {selectedProgramme && (
                <CustomDropdown
                  label="Module / Course"
                  value={selectedModule}
                  options={getModuleOptions()}
                  onSelect={(mod) => setSelectedModule(mod)}
                  visible={showModuleDropdown}
                  setVisible={setShowModuleDropdown}
                  displayKey="name"
                />
              )}

              {moduleDetails && (
                <View style={styles.infoSection}>
                  <Text style={styles.infoTitle}>Course Information</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Course Code:</Text>
                    <Text style={styles.infoValue}>{moduleDetails.code}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Registered Students:</Text>
                    <Text style={styles.infoValue}>{moduleDetails.students}</Text>
                  </View>
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Week of Reporting</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g., Week 9"
                  placeholderTextColor="#bbb"
                  value={formData.weekOfReporting}
                  onChangeText={(v) => updateField('weekOfReporting', v)}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Date of Lecture</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g., 15 Apr 2026"
                  placeholderTextColor="#bbb"
                  value={formData.dateOfLecture}
                  onChangeText={(v) => updateField('dateOfLecture', v)}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Students Present</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="Number of students who attended"
                  placeholderTextColor="#bbb"
                  value={formData.studentsPresent}
                  onChangeText={(v) => updateField('studentsPresent', v)}
                  keyboardType="numeric"
                />
                {moduleDetails && (
                  <Text style={styles.helperText}>Max: {moduleDetails.students} students</Text>
                )}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Venue</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g., Room B204, Lab A1"
                  placeholderTextColor="#bbb"
                  value={formData.venue}
                  onChangeText={(v) => updateField('venue', v)}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Scheduled Time</Text>
                <TextInput
                  style={styles.fieldInput}
                  placeholder="e.g., 08:00 AM - 10:00 AM"
                  placeholderTextColor="#bbb"
                  value={formData.scheduledTime}
                  onChangeText={(v) => updateField('scheduledTime', v)}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Topic Taught</Text>
                <TextInput
                  style={[styles.fieldInput, styles.textArea]}
                  placeholder="Main topic covered during the lecture"
                  placeholderTextColor="#bbb"
                  value={formData.topicTaught}
                  onChangeText={(v) => updateField('topicTaught', v)}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Learning Outcomes</Text>
                <TextInput
                  style={[styles.fieldInput, styles.textArea]}
                  placeholder="What students should be able to do after this lecture"
                  placeholderTextColor="#bbb"
                  value={formData.learningOutcomes}
                  onChangeText={(v) => updateField('learningOutcomes', v)}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Recommendations</Text>
                <TextInput
                  style={[styles.fieldInput, styles.textArea]}
                  placeholder="Any recommendations or notes for the PRL"
                  placeholderTextColor="#bbb"
                  value={formData.recommendations}
                  onChangeText={(v) => updateField('recommendations', v)}
                  multiline
                  numberOfLines={3}
                />
              </View>

              <View style={styles.buttonContainer}>
                <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={onClose} disabled={submitting}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.button, styles.submitButton]} onPress={handleSubmit} disabled={submitting}>
                  {submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.submitButtonText}>Submit Report</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: LC_DARK },
  scrollContent: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '800', color: '#fff', letterSpacing: -0.4 },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  closeButtonText: { color: '#fff', fontSize: 18, fontWeight: '600' },
  formCard: { backgroundColor: '#fff', borderRadius: 16, padding: 20, marginBottom: 20 },
  infoSection: { backgroundColor: LC_LIGHT, borderRadius: 12, padding: 14, marginBottom: 16 },
  infoTitle: { fontSize: 12, fontWeight: '700', color: LC_ACCENT, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  infoRow: { flexDirection: 'row', marginBottom: 6 },
  infoLabel: { width: 120, fontSize: 13, color: '#666', fontWeight: '500' },
  infoValue: { flex: 1, fontSize: 13, color: '#111', fontWeight: '600' },
  fieldGroup: { marginBottom: 16 },
  fieldLabel: { fontSize: 11, color: '#888', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  fieldInput: { backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 13, color: '#111' },
  textArea: { textAlignVertical: 'top', minHeight: 80 },
  helperText: { fontSize: 11, color: '#888', marginTop: 4, marginLeft: 4 },
  dropdownContainer: { marginBottom: 16, zIndex: 100 },
  dropdownButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8F8F6', borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.12)', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12 },
  dropdownButtonText: { fontSize: 13, color: '#111', flex: 1 },
  dropdownArrow: { fontSize: 12, color: '#888' },
  dropdownList: { position: 'absolute', top: 70, left: 0, right: 0, backgroundColor: '#fff', borderWidth: 0.5, borderColor: '#ddd', borderRadius: 10, zIndex: 1000, maxHeight: 200, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 5 },
  dropdownItem: { padding: 12, borderBottomWidth: 0.5, borderBottomColor: '#eee' },
  dropdownItemText: { fontSize: 13, color: '#111' },
  buttonContainer: { flexDirection: 'row', gap: 12, marginTop: 20 },
  button: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: '#f0f0f0' },
  cancelButtonText: { color: '#666', fontSize: 14, fontWeight: '600' },
  submitButton: { backgroundColor: LC_ACCENT },
  submitButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});

export default LectureReportForm;
