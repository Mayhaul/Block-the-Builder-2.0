import express from 'express';
import passport from 'passport';
import User from '../models/user.model.js';

const router = express.Router();

const publicUser = (user) => ({
    id: user._id,
    name: user.username,
    email: user.email,
    createdAt: user.createdAt
});

router.post('/register', async (req, res, next) => {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';

        if (!name || name.length < 3 || name.length > 30) {
            return res.status(400).json({ success: false, message: 'Name must be between 3 and 30 characters.' });
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
        }
        if (password.length < 8) {
            return res.status(400).json({ success: false, message: 'Password must contain at least 8 characters.' });
        }

        const existingUser = await User.findOne({ email }).select('_id').lean();
        if (existingUser) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }

        const user = new User({ username: name, email });
        const registeredUser = await User.register(user, password);

        req.login(registeredUser, (error) => {
            if (error) return next(error);
            return res.status(201).json({ success: true, user: publicUser(registeredUser) });
        });
    } catch (error) {
        if (error.name === 'UserExistsError' || error.code === 11000) {
            return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
        }
        next(error);
    }
});

router.post('/login',
    passport.authenticate('local', { failWithError: true }),
    (req, res) => {
        User.findByIdAndUpdate(req.user._id, { lastLogin: new Date() }, { new: true })
            .then((user) => res.status(200).json({ success: true, user: publicUser(user || req.user) }))
            .catch((error) => res.status(500).json({ success: false, message: 'Could not update login activity.' }));
    },
    (error, req, res, next) => {
        if (res.headersSent) return next(error);
        return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }
);

router.post('/logout', (req, res, next) => {
    req.logout((error) => {
        if (error) return next(error);
        req.session.destroy((sessionError) => {
            if (sessionError) return next(sessionError);
            res.clearCookie('connect.sid');
            return res.status(200).json({ success: true, message: 'Logged out.' });
        });
    });
});

router.get('/me', (req, res) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Not logged in.' });
    return res.status(200).json({ success: true, user: publicUser(req.user) });
});

// Intentionally deferred: password reset, password change and profile/account updates.
router.post('/forgot-password', (req, res) => res.status(501).json({ success: false, message: 'Password reset is not implemented yet.' }));
router.post('/change-password', (req, res) => res.status(501).json({ success: false, message: 'Password changes are not implemented yet.' }));
router.patch('/profile', (req, res) => res.status(501).json({ success: false, message: 'Profile updates are not implemented yet.' }));

export default router;
