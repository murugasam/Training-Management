const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { normalizeName } = require('../utils/normalize');
const { User } = require('../models/user');
const { AuditLog } = require('../models/auditLog');
const { Subject } = require('../models/subject');
const { Course } = require('../models/course');
const { Batch } = require('../models/batch');
const { Student } = require('../models/students');
const { Trainer } = require('../models/trainer');
const { Attendance } = require('../models/attendance');
const { Payment } = require('../models/payment');
const { Enquiry } = require('../models/enquiry');
const { Schedule } = require('../models/schedule');
const { Exam } = require('../models/exam');
const { Certificate } = require('../models/certificate');
const { Notification } = require('../models/notification');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
        const match = line.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*)?\s*$/);
        if (!match || process.env[match[1]] !== undefined) continue;
        let value = (match[2] || '').trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        process.env[match[1]] = value;
    }
}

const LEGACY_INDEXES = {
    subjects: ['name_1', 'organization_1_name_1'],
    courses: ['name_1', 'organization_1_name_1'],
    batches: ['name_1_course_1', 'organization_1_name_1_course_1'],
    students: ['name_1_batch_1', 'organization_1_name_1_batch_1'],
    attendances: ['organization_1_batch_1_student_1_dateKey_1'],
    payments: ['organization_1_receiptNo_1'],
};

async function dropLegacyIndexes(db) {
    for (const [colName, idxNames] of Object.entries(LEGACY_INDEXES)) {
        const col = db.collection(colName);
        const existing = await col.indexes().catch(() => []);
        const existingNames = new Set(existing.map((i) => i.name));
        for (const name of idxNames) {
            if (existingNames.has(name)) {
                await col.dropIndex(name);
                console.log(`Dropped legacy index ${colName}.${name}`);
            }
        }
    }
}

async function runMigration() {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
        console.error('MONGODB_URI is required in backend/.env');
        process.exit(1);
    }

    await mongoose.connect(mongoUri);
    const db = mongoose.connection.db;

    const users = await User.find({}).select('_id organization');
    const orgUsersMap = new Map();
    for (const u of users) {
        const orgId = String(u.organization);
        if (!orgUsersMap.has(orgId)) orgUsersMap.set(orgId, []);
        orgUsersMap.get(orgId).push(u._id);
    }

    const auditCreates = await AuditLog.find({ action: { $in: ['CREATE', 'ISSUE_CERTIFICATE', 'RECORD_PAYMENT'] } })
        .select('resourceId actor')
        .lean();
    const auditActorByResource = new Map();
    for (const log of auditCreates) {
        if (log.resourceId && log.actor) {
            auditActorByResource.set(String(log.resourceId), log.actor);
        }
    }

    const targets = [
        { name: 'Subject', model: Subject, hasNormalizedName: true, directUserField: null },
        { name: 'Course', model: Course, hasNormalizedName: true, directUserField: null },
        { name: 'Batch', model: Batch, hasNormalizedName: true, directUserField: null },
        { name: 'Student', model: Student, hasNormalizedName: true, directUserField: 'user' },
        { name: 'Trainer', model: Trainer, hasNormalizedName: false, directUserField: 'user' },
        { name: 'Attendance', model: Attendance, hasNormalizedName: false, directUserField: 'markedBy' },
        { name: 'Payment', model: Payment, hasNormalizedName: false, directUserField: null },
        { name: 'Enquiry', model: Enquiry, hasNormalizedName: false, directUserField: null },
        { name: 'Schedule', model: Schedule, hasNormalizedName: false, directUserField: null },
        { name: 'Exam', model: Exam, hasNormalizedName: false, directUserField: null },
        { name: 'Certificate', model: Certificate, hasNormalizedName: false, directUserField: 'issuedBy' },
        { name: 'Notification', model: Notification, hasNormalizedName: false, directUserField: 'targetUser' },
    ];

    const unmappedReport = [];
    const summary = {};

    for (const t of targets) {
        const col = t.model.collection;
        const docs = await col.find({}).toArray();
        let updated = 0;
        let skippedUnmapped = 0;

        for (const doc of docs) {
            const setFields = {};
            if (!doc.ownerUserId) {
                let candidate = null;
                if (t.directUserField && doc[t.directUserField]) {
                    candidate = doc[t.directUserField];
                } else if (auditActorByResource.has(String(doc._id))) {
                    candidate = auditActorByResource.get(String(doc._id));
                } else if (doc.organization) {
                    const orgUsers = orgUsersMap.get(String(doc.organization)) || [];
                    if (orgUsers.length === 1) {
                        candidate = orgUsers[0];
                    }
                }

                if (candidate) {
                    setFields.ownerUserId = candidate;
                } else {
                    skippedUnmapped++;
                    unmappedReport.push({
                        collection: t.name,
                        _id: String(doc._id),
                        organization: doc.organization ? String(doc.organization) : null,
                        label: doc.name || doc.title || doc.receiptNo || doc.certificateNo || '',
                    });
                }
            }

            if (t.hasNormalizedName && doc.name && !doc.normalizedName) {
                setFields.normalizedName = normalizeName(doc.name);
            }

            if (Object.keys(setFields).length > 0) {
                await col.updateOne({ _id: doc._id }, { $set: setFields });
                updated++;
            }
        }

        summary[t.name] = { total: docs.length, updated, unmapped: skippedUnmapped };
    }

    await dropLegacyIndexes(db);

    for (const t of targets) {
        if (summary[t.name].unmapped === 0) {
            await t.model.syncIndexes();
        } else {
            console.warn(`Skipped syncIndexes for ${t.name} (${summary[t.name].unmapped} unmapped record(s)).`);
        }
    }
    console.log('Synced user-scoped indexes for all fully mapped collections.');

    console.log('Migration summary:', JSON.stringify(summary, null, 2));
    if (unmappedReport.length > 0) {
        console.log('Records requiring manual ownerUserId mapping:', JSON.stringify(unmappedReport, null, 2));
    }

    await mongoose.disconnect();
}

runMigration().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
});
