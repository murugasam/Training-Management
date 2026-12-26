const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
    organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String },
    details: { type: String },
}, { timestamps: true });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);
exports.AuditLog = AuditLog;
