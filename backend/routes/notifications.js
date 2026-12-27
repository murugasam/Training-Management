const express = require('express');
const router = express.Router();
const { Notification } = require('../models/notification');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth);

router.get('/', async (req, res) => {
    try {
        const list = await Notification.find({
            ownerUserId: req.user.id,
            organization: req.auth.organizationId,
        })
            .sort({ createdAt: -1 })
            .limit(30);
        res.json(list);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.post('/', requireRole('institute_admin', 'staff'), async (req, res) => {
    try {
        const title = String(req.body.title || '').trim();
        const message = String(req.body.message || '').trim();
        if (!title || !message) return res.status(400).json({ message: 'Title and message are required.' });

        const created = await Notification.create({
            organization: req.auth.organizationId,
            ownerUserId: req.user.id,
            title,
            message,
            category: req.body.category || 'Announcement',
        });
        res.status(201).json(created);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

router.put('/:id/read', async (req, res) => {
    try {
        const updated = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                ownerUserId: req.user.id,
                organization: req.auth.organizationId,
            },
            { read: true },
            { new: true }
        );
        if (!updated) return res.status(404).json({ message: 'Notification not found.' });
        res.json(updated);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
