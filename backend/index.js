const express = require('express');
const cors    = require('cors');
const admin   = require('firebase-admin');
const dotenv  = require('dotenv');

dotenv.config();

//Firebase Admin Initialisation
admin.initializeApp({
  credential: admin.credential.cert(require('./serviceAccount.json')),
});

const db        = admin.firestore();
const messaging = admin.messaging();
const app       = express();

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// LOGGING HELPERS

/**
 * Writes a log entry to the "logs" Firestore collection and also prints
 * to the console so you can read it in your terminal / hosting dashboard.
 *
 * @param {'info'|'warn'|'error'} level
 * @param {string}               message  
 * @param {object}               [meta]   
 */
async function log(level, message, meta = {}) {
  const entry = {
    level,
    message,
    meta,
    timestamp: new Date().toISOString(),
  };

  // Always print to the server console
  const consoleFn = level === 'error' ? console.error
                  : level === 'warn'  ? console.warn
                  : console.log;
  consoleFn(`[${level.toUpperCase()}] ${message}`, meta);

  // Persist to Firestore asynchronously (don't block the response)
  try {
    await db.collection('logs').add(entry);
  } catch (err) {
    // If the DB write fails, just keep logging to console
    console.error('[LOGGER] Failed to write log to Firestore:', err.message);
  }
}


// MIDDLEWARE – request logger
app.use((req, _res, next) => {
  console.log(`[REQUEST] ${req.method} ${req.path}`);
  next();
});

// VALIDATION HELPERS
 // Validates a report payload and returns an array of error strings.
// Returns an empty array when the payload is valid.

function validateReport(data) {
  const errors = [];
  const required = [
    'faculty', 'className', 'courseName', 'courseCode',
    'lecturerName', 'venue', 'scheduledTime', 'topicTaught',
    'learningOutcomes', 'date',
  ];
  required.forEach(field => {
    if (!(data[field] || '').trim()) {
      errors.push(`${field} is required.`);
    }
  });

  const week = Number(data.week);
  if (!Number.isInteger(week) || week <= 0) {
    errors.push('week must be a positive integer.');
  }

  const registered = Number(data.studentsRegistered);
  const present    = Number(data.studentsPresent);
  if (!Number.isInteger(registered) || registered <= 0) {
    errors.push('studentsRegistered must be a positive integer.');
  }
  if (!Number.isInteger(present) || present < 0) {
    errors.push('studentsPresent must be zero or greater.');
  }
  if (present > registered) {
    errors.push('studentsPresent cannot exceed studentsRegistered.');
  }

  return errors;
}
 //Validates a module assignment payload.
 
function validateAssignment(data) {
  const errors = [];
  const required = [
    'programmeName', 'courseName', 'courseCode',
    'lecturerId', 'lecturerName',
  ];
  required.forEach(field => {
    if (!(data[field] || '').trim()) {
      errors.push(`${field} is required.`);
    }
  });

  const students = Number(data.registeredStudents);
  if (!Number.isInteger(students) || students <= 0) {
    errors.push('registeredStudents must be a positive integer.');
  }

  return errors;
}

// FCM (CLOUD MESSAGING) HELPERS

/**
 * Sends an FCM notification to a single device token.
 *
 * @param {string} token   The recipient device's FCM registration token
 * @param {string} title   Notification title
 * @param {string} body    Notification body text
 * @param {object} [data]  Optional key-value data payload
 */
async function sendNotification(token, title, body, data = {}) {
  if (!token) {
    await log('warn', 'sendNotification called with no token', { title, body });
    return;
  }

  const message = {
    token,
    notification: { title, body },
    data: Object.fromEntries(
      Object.entries(data).map(([k, v]) => [k, String(v)])
    ),
    android: { priority: 'high' },
    apns:    { payload: { aps: { sound: 'default' } } },
  };

  try {
    const response = await messaging.send(message);
    await log('info', 'FCM notification sent', { token: token.slice(0, 20) + '…', title, response });
  } catch (err) {
    await log('error', 'FCM send failed', { error: err.message, token: token.slice(0, 20) + '…' });
  }
}

/**
 * Sends an FCM notification to every user in a given role.
 * Looks up FCM tokens from each user document (field: "fcmToken").
 *
 * @param {'student'|'lecturer'|'prl'|'pl'} role
 * @param {string} title
 * @param {string} body
 * @param {object} [data]
 */
async function notifyRole(role, title, body, data = {}) {
  try {
    const snapshot = await db.collection('users').where('role', '==', role).get();
    const sends    = [];
    snapshot.forEach(doc => {
      const token = doc.data().fcmToken;
      if (token) sends.push(sendNotification(token, title, body, data));
    });
    await Promise.all(sends);
    await log('info', `Notified ${sends.length} users with role "${role}"`, { title });
  } catch (err) {
    await log('error', 'notifyRole failed', { role, error: err.message });
  }
}

// ROUTES

// Health check
app.get('/', (_req, res) => {
  res.json({ message: 'LUCT Reporting Backend is running!' });
});

// REPORTS
// GET reports  – fetch all reports (optionally filtered by ?faculty=FICT)
app.get('/reports', async (req, res) => {
  try {
    const { faculty, lecturerId, status } = req.query;
    let query = db.collection('reports').orderBy('timestamp', 'desc');

    if (faculty)    query = query.where('faculty',    '==', faculty);
    if (lecturerId) query = query.where('lecturerId', '==', lecturerId);
    if (status)     query = query.where('status',     '==', status);

    const snapshot = await query.get();
    const reports  = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    await log('info', 'Reports fetched', { count: reports.length, filters: { faculty, lecturerId, status } });
    res.json(reports);
  } catch (err) {
    await log('error', 'GET /reports failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

//reports:id  – fetch a single report
app.get('/reports/:id', async (req, res) => {
  try {
    const snap = await db.collection('reports').doc(req.params.id).get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    res.json({ id: snap.id, ...snap.data() });
  } catch (err) {
    await log('error', 'GET /reports/:id failed', { id: req.params.id, error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// reports  – create a new report and notify PRL/PL
app.post('/reports', async (req, res) => {
  try {
    const data   = req.body;
    const errors = validateReport(data);
    if (errors.length) {
      return res.status(400).json({ errors });
    }

    const timestamp = new Date().toISOString();
    const payload   = {
      ...data,
      faculty:    (data.faculty    || '').trim(),
      className:  (data.className  || '').trim(),
      courseCode: (data.courseCode || '').trim().toUpperCase(),
      status:     'submitted',
      timestamp,
      createdAt:  timestamp,
      updatedAt:  timestamp,
    };

    const ref = await db.collection('reports').add(payload);
    await log('info', 'Report created', { reportId: ref.id, lecturerId: data.lecturerId });

    // Notify PRL and PL that a new report has been submitted
    const notifBody = `${data.lecturerName} submitted a report for ${data.courseName}.`;
    await notifyRole('prl', 'New Report Submitted', notifBody, { reportId: ref.id });
    await notifyRole('pl',  'New Report Submitted', notifBody, { reportId: ref.id });

    res.status(201).json({ id: ref.id, ...payload });
  } catch (err) {
    await log('error', 'POST /reports failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// PATCH reports:id/feedback  – PRL/PL adds feedback to a report
app.patch('/reports/:id/feedback', async (req, res) => {
  try {
    const { feedback, reviewerName } = req.body;
    if (!(feedback || '').trim()) {
      return res.status(400).json({ error: 'feedback is required.' });
    }

    const ref  = db.collection('reports').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    const now = new Date().toISOString();
    await ref.update({
      feedback:     feedback.trim(),
      status:       'reviewed',
      feedbackDate: now,
      updatedAt:    now,
    });

    await log('info', 'Feedback submitted', { reportId: req.params.id, reviewer: reviewerName });

    // Notify the lecturer that their report was reviewed
    const report      = snap.data();
    const lecturerDoc = await db.collection('users').doc(report.lecturerId || '').get();
    const fcmToken    = lecturerDoc.exists ? lecturerDoc.data().fcmToken : null;
    await sendNotification(
      fcmToken,
      'Report Reviewed',
      `Your report for ${report.courseName} has been reviewed by ${reviewerName || 'a Principal Lecturer'}.`,
      { reportId: req.params.id }
    );

    res.json({ success: true });
  } catch (err) {
    await log('error', 'PATCH /reports/:id/feedback failed', { id: req.params.id, error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// DELETE reports:id  – remove a report
app.delete('/reports/:id', async (req, res) => {
  try {
    const ref  = db.collection('reports').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Report not found.' });
    }
    await ref.delete();
    await log('info', 'Report deleted', { reportId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    await log('error', 'DELETE /reports/:id failed', { id: req.params.id, error: err.message });
    res.status(500).json({ error: err.message });
  }
});


// USERS
//users  – list all users (optionally ?role=lecturer)
app.get('/users', async (req, res) => {
  try {
    const { role } = req.query;
    let query = db.collection('users');
    if (role) query = query.where('role', '==', role);

    const snapshot = await query.get();
    const users    = snapshot.docs.map(doc => {
      const { fcmToken, ...safeData } = doc.data(); // Never expose FCM tokens
      return { id: doc.id, ...safeData };
    });

    await log('info', 'Users fetched', { count: users.length, role });
    res.json(users);
  } catch (err) {
    await log('error', 'GET /users failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

//users/:id – save or update a user's FCM device token
// Called by the mobile app when the user logs in or the token is refreshed
app.patch('/users/:id/fcm-token', async (req, res) => {
  try {
    const { token } = req.body;
    if (!(token || '').trim()) {
      return res.status(400).json({ error: 'token is required.' });
    }

    const ref  = db.collection('users').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await ref.update({ fcmToken: token.trim(), updatedAt: new Date().toISOString() });
    await log('info', 'FCM token updated', { userId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    await log('error', 'PATCH /users/:id/fcm-token failed', { id: req.params.id, error: err.message });
    res.status(500).json({ error: err.message });
  }
});


// MODULE ASSIGNMENTS
//assignments  – get all module assignments
app.get('/assignments', async (req, res) => {
  try {
    const { faculty, lecturerId } = req.query;
    let query = db.collection('moduleAssignments');
    if (faculty)    query = query.where('facultyKey',  '==', faculty);
    if (lecturerId) query = query.where('lecturerId',  '==', lecturerId);

    const snapshot    = await query.get();
    const assignments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    await log('info', 'Assignments fetched', { count: assignments.length });
    res.json(assignments);
  } catch (err) {
    await log('error', 'GET /assignments failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

//assignments  – create a new module assignment and notify the lecturer
app.post('/assignments', async (req, res) => {
  try {
    const data   = { ...req.body, facultyKey: 'FICT' };
    const errors = validateAssignment(data);
    if (errors.length) {
      return res.status(400).json({ errors });
    }

    const now     = new Date().toISOString();
    const payload = {
      ...data,
      facultyKey:        'FICT',
      programmeName:     (data.programmeName || '').trim(),
      courseName:        (data.courseName    || '').trim(),
      courseCode:        (data.courseCode    || '').trim().toUpperCase(),
      lecturerName:      (data.lecturerName  || '').trim(),
      registeredStudents: Number(data.registeredStudents),
      createdAt: now,
      updatedAt: now,
    };

    const ref = await db.collection('moduleAssignments').add(payload);
    await log('info', 'Assignment created', { assignmentId: ref.id, lecturerId: data.lecturerId });

    // Notify the assigned lecturer
    const lecturerDoc = await db.collection('users').doc(data.lecturerId).get();
    const fcmToken    = lecturerDoc.exists ? lecturerDoc.data().fcmToken : null;
    await sendNotification(
      fcmToken,
      ' New Module Assigned',
      `You have been assigned to teach ${data.courseName} (${(data.courseCode || '').toUpperCase()}).`,
      { assignmentId: ref.id }
    );

    res.status(201).json({ id: ref.id, ...payload });
  } catch (err) {
    await log('error', 'POST /assignments failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// DELETE /assignments/:id remove a module assignment
app.delete('/assignments/:id', async (req, res) => {
  try {
    const ref  = db.collection('moduleAssignments').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }
    await ref.delete();
    await log('info', 'Assignment deleted', { assignmentId: req.params.id });
    res.json({ success: true });
  } catch (err) {
    await log('error', 'DELETE /assignments/:id failed', { id: req.params.id, error: err.message });
    res.status(500).json({ error: err.message });
  }
});


// RATINGS

//ratings  – get ratings (optionally filtered by lecturerId= or ?faculty=)
app.get('/ratings', async (req, res) => {
  try {
    const { lecturerId, faculty } = req.query;
    let query = db.collection('ratings');
    if (lecturerId) query = query.where('lecturerId', '==', lecturerId);
    if (faculty)    query = query.where('faculty',    '==', faculty);

    const snapshot = await query.get();
    const ratings  = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    await log('info', 'Ratings fetched', { count: ratings.length });
    res.json(ratings);
  } catch (err) {
    await log('error', 'GET /ratings failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});


// NOTIFICATIONS (manual trigger from PL)

//notify  – send a notification to a specific user or role
// Body: { userId?, role?, title, body, data? }
app.post('/notify', async (req, res) => {
  try {
    const { userId, role, title, body, data } = req.body;
    if (!title || !body) {
      return res.status(400).json({ error: 'title and body are required.' });
    }

    if (userId) {
      // Send to a single user by their UID
      const userSnap = await db.collection('users').doc(userId).get();
      if (!userSnap.exists) {
        return res.status(404).json({ error: 'User not found.' });
      }
      const token = userSnap.data().fcmToken;
      await sendNotification(token, title, body, data || {});
      await log('info', 'Manual notification sent to user', { userId, title });
      return res.json({ success: true, sentTo: 'user' });
    }

    if (role) {
      // Broadcast to all users with a given role
      await notifyRole(role, title, body, data || {});
      await log('info', 'Manual notification sent to role', { role, title });
      return res.json({ success: true, sentTo: 'role', role });
    }

    return res.status(400).json({ error: 'Provide either userId or role.' });
  } catch (err) {
    await log('error', 'POST /notify failed', { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// LOGS (admin only)

// GET /logs – retrieve recent server logs
app.get('/logs', async (req, res) => {
  try {
    const level = req.query.level;
    const limit = Math.min(Number(req.query.limit) || 100, 500);

    let query = db.collection('logs').orderBy('timestamp', 'desc').limit(limit);
    if (level) query = query.where('level', '==', level);

    const snapshot = await query.get();
    const logs     = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    res.json(logs);
  } catch (err) {
    console.error('[GET /logs] failed:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GLOBAL ERROR HANDLER
app.use((err, _req, res, _next) => {
  log('error', 'Unhandled server error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error.' });
});

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});


// START SERVER
app.listen(PORT, () => {
  console.log(`LUCT Backend running on http://localhost:${PORT}`);
});

module.exports = { db, admin, messaging };