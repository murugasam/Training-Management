const express = require('express');
const router = express.Router();
const { Organization } = require('../models/organization');
const { requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole('super_admin'));

router.get('/', async (req, res) => {
    try {
        const orgs = await Organization.find().sort({ createdAt: -1 });
        res.json(orgs);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const org = await Organization.findByIdAndUpdate(
            req.params.id,
            {
                ...(req.body.subscriptionPlan && { subscriptionPlan: req.body.subscriptionPlan }),
                ...(req.body.status && { status: req.body.status }),
            },
            { new: true }
        );
        if (!org) return res.status(404).json({ message: 'Organization not found.' });
        res.json(org);
    } catch (err) {
        res.status(400).json({ message: err.message });
    }
});

module.exports = router;
