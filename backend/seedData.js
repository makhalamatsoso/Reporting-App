const admin = require('firebase-admin');
const { getAuth } = require('firebase-admin/auth');

// Initialize Firebase Admin
// Make sure you have your service account file
let serviceAccount;
try {
  serviceAccount = require('./serviceAccountKey.json');
} catch (e) {
  console.log('No service account file found. Using application default credentials.');
  serviceAccount = null;
}

if (serviceAccount) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
} else {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = getAuth();

// FICT only - all data for FICT faculty
const FICT_FACULTY = 'FICT';

// Sample users for FICT faculty
const SAMPLE_USERS = [
  // Program Leader
  { email: 'pl@luct.ac.ls', password: 'password123', name: 'Dr. John Smith', role: 'pl', faculty: 'FICT' },
  
  // Principal Lecturer
  { email: 'prl@luct.ac.ls', password: 'password123', name: 'Mr. Kapela Morutwa', role: 'prl', faculty: 'FICT' },
  
  // Lecturers
  { email: 'lecturer1@luct.ac.ls', password: 'password123', name: 'Mr. Thato Makheka', role: 'lecturer', faculty: 'FICT' },
  { email: 'lecturer2@luct.ac.ls', password: 'password123', name: 'Ms. Khauhelo Mahlakeng', role: 'lecturer', faculty: 'FICT' },
  { email: 'lecturer3@luct.ac.ls', password: 'password123', name: 'Mr. Tsietsi Matjele', role: 'lecturer', faculty: 'FICT' },
  
  // Students
  { email: 'student1@luct.ac.ls', password: 'password123', name: 'John Student', role: 'student', faculty: 'FICT' },
  { email: 'student2@luct.ac.ls', password: 'password123', name: 'Jane Student', role: 'student', faculty: 'FICT' },
];

// Sample programmes for FICT
const SAMPLE_PROGRAMMES = [
  { name: 'BSc Software Engineering', level: 'Degree', faculty: 'FICT' },
  { name: 'BSc Information Technology', level: 'Degree', faculty: 'FICT' },
  { name: 'BSc Business Information Technology', level: 'Degree', faculty: 'FICT' },
  { name: 'Diploma in Information Technology', level: 'Diploma', faculty: 'FICT' },
  { name: 'Diploma in Software Development', level: 'Diploma', faculty: 'FICT' },
];

// Sample modules for FICT
const SAMPLE_MODULES = [
  { name: 'Web Development', code: 'ICT301', programme: 'BSc Software Engineering', faculty: 'FICT' },
  { name: 'Database Systems', code: 'ICT205', programme: 'BSc Software Engineering', faculty: 'FICT' },
  { name: 'Programming Fundamentals', code: 'ICT101', programme: 'BSc Information Technology', faculty: 'FICT' },
  { name: 'Computer Networks', code: 'ICT208', programme: 'BSc Information Technology', faculty: 'FICT' },
  { name: 'E-Commerce', code: 'BIT301', programme: 'BSc Business Information Technology', faculty: 'FICT' },
  { name: 'Project Management', code: 'BIT302', programme: 'BSc Business Information Technology', faculty: 'FICT' },
  { name: 'Mobile Device Programming', code: 'ICT401', programme: 'BSc Software Engineering', faculty: 'FICT' },
];

// Sample reports
const SAMPLE_REPORTS = [
  {
    faculty: 'FICT',
    lecturerName: 'Mr. Thato Makheka',
    programme: 'BSc Software Engineering',
    courseName: 'Web Development',
    courseCode: 'ICT301',
    week: 8,
    date: '10 Apr 2026',
    studentsPresent: 34,
    studentsRegistered: 37,
    venue: 'Room B204',
    scheduledTime: '08:00-10:00',
    topicTaught: 'React Native Navigation',
    learningOutcomes: 'Students can implement stack and tab navigation',
    recommendations: '',
    status: 'pending',
    timestamp: new Date(),
  },
  {
    faculty: 'FICT',
    lecturerName: 'Mr. Thato Makheka',
    programme: 'BSc Information Technology',
    courseName: 'Programming Fundamentals',
    courseCode: 'ICT101',
    week: 8,
    date: '11 Apr 2026',
    studentsPresent: 40,
    studentsRegistered: 42,
    venue: 'Lab A1',
    scheduledTime: '10:00-12:00',
    topicTaught: 'Functions and Scope',
    learningOutcomes: 'Students understand function declarations and scope',
    recommendations: 'Need more practical exercises',
    status: 'pending',
    timestamp: new Date(),
  },
  {
    faculty: 'FICT',
    lecturerName: 'Ms. Khauhelo Mahlakeng',
    programme: 'BSc Software Engineering',
    courseName: 'Database Systems',
    courseCode: 'ICT205',
    week: 7,
    date: '03 Apr 2026',
    studentsPresent: 32,
    studentsRegistered: 35,
    venue: 'Room C101',
    scheduledTime: '12:00-14:00',
    topicTaught: 'SQL Joins and Subqueries',
    learningOutcomes: 'Students can write complex SQL queries',
    recommendations: 'Good progress overall',
    status: 'reviewed',
    timestamp: new Date(),
  },
];

// Sample feedback
const SAMPLE_FEEDBACK = [
  {
    feedback: 'Excellent report! The attendance is good. Keep up the practical examples.',
    prlName: 'Mr. Kapela Morutwa',
    createdAt: new Date(),
  },
];

async function seedDatabase() {
  console.log('🌱 Starting database seeding for FICT faculty...');
  
  const userIds = {};
  
  // Create users
  console.log('\n Creating users...');
  for (const user of SAMPLE_USERS) {
    try {
      // Check if user already exists
      let userRecord;
      try {
        userRecord = await auth.getUserByEmail(user.email);
        console.log(`User already exists: ${user.email}`);
      } catch (e) {
        userRecord = await auth.createUser({
          email: user.email,
          password: user.password,
          displayName: user.name,
        });
        console.log(`  ✓ Created user: ${user.email} (${user.role})`);
      }
      
      userIds[user.email] = userRecord.uid;
      
      // Store user data in Firestore
      await db.collection('users').doc(userRecord.uid).set({
        name: user.name,
        email: user.email,
        role: user.role,
        faculty: user.faculty,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
      
      // Set custom claims
      await auth.setCustomUserClaims(userRecord.uid, {
        role: user.role,
        faculty: user.faculty,
      });
    } catch (error) {
      console.log(`  ✗ Error with user ${user.email}:`, error.message);
    }
  }
  
  // Create faculty structure
  console.log('\n Creating faculty structure...');
  await db.collection('faculty').doc('FICT').set({
    key: 'FICT',
    name: 'Faculty of Information and Communication Technology',
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });
  console.log('  ✓ Faculty structure: FICT');
  
  // Create programmes
  console.log('\n Creating programmes...');
  const programmeIds = {};
  for (const programme of SAMPLE_PROGRAMMES) {
    const programmeRef = await db.collection('programmes').add({
      ...programme,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    programmeIds[programme.name] = programmeRef.id;
    console.log(`  ✓ Programme: ${programme.name}`);
  }
  
  // Create modules
  console.log('\n Creating modules...');
  for (const module of SAMPLE_MODULES) {
    await db.collection('modules').add({
      ...module,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log(`  ✓ Module: ${module.name} (${module.code})`);
  }
  
  //  Get lecturer IDs for reports
  const lecturer1 = await auth.getUserByEmail('lecturer1@luct.ac.ls');
  const lecturer2 = await auth.getUserByEmail('lecturer2@luct.ac.ls');
  
  // Create reports
  console.log('\n Creating reports...');
  const reportIds = [];
  for (let i = 0; i < SAMPLE_REPORTS.length; i++) {
    const report = SAMPLE_REPORTS[i];
    const lecturerId = report.lecturerName === 'Mr. Thato Makheka' ? lecturer1.uid : lecturer2.uid;
    
    const reportRef = await db.collection('reports').add({
      ...report,
      lecturerId,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
    reportIds.push(reportRef.id);
    console.log(`  ✓ Report: ${report.courseName} (Week ${report.week})`);
  }
  
  // Add feedback to reviewed report
  console.log('\n Adding feedback...');
  const prlUser = await auth.getUserByEmail('prl@luct.ac.ls');
  
  // Find the reviewed report
  const reviewedReportQuery = await db.collection('reports')
    .where('status', '==', 'reviewed')
    .limit(1)
    .get();
  
  if (!reviewedReportQuery.empty) {
    const reviewedReport = reviewedReportQuery.docs[0];
    await db.collection('feedback').add({
      reportId: reviewedReport.id,
      feedback: SAMPLE_FEEDBACK[0].feedback,
      prlName: SAMPLE_FEEDBACK[0].prlName,
      prlId: prlUser.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    
    // Update the report with feedback
    await reviewedReport.ref.update({
      feedback: SAMPLE_FEEDBACK[0].feedback,
      feedbackDate: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: SAMPLE_FEEDBACK[0].prlName,
    });
    console.log('  ✓ Feedback added to reviewed report');
  }
  
  console.log('\nDatabase seeding completed for FICT faculty!');
  console.log('\n Summary:');
  console.log(`  - Users created: ${SAMPLE_USERS.length}`);
  console.log(`  - Programmes: ${SAMPLE_PROGRAMMES.length}`);
  console.log(`  - Modules: ${SAMPLE_MODULES.length}`);
  console.log(`  - Reports: ${SAMPLE_REPORTS.length}`);
  console.log('\n Test Logins:');
  console.log('  PL:      pl@luct.ac.ls / password123');
  console.log('  PRL:     prl@luct.ac.ls / password123');
  console.log('  Lecturer: lecturer1@luct.ac.ls / password123');
  console.log('  Student: student1@luct.ac.ls / password123');
}

// Run seeding
seedDatabase().then(() => {
  console.log('\n🎉 Done!');
  process.exit(0);
}).catch((error) => {
  console.error('\n❌ Error seeding database:', error);
  process.exit(1);
});