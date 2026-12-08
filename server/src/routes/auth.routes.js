import express, { response } from 'express'
const router = express.Router();
import User from '../models/user.model.js';
import passport from 'passport'

// Register the user.
router.post('/register', async (req,res)=>{

    try{

        const {name,email,password} = req.body;
        
        const user = new User({
                username: name,
                email: email
        });

    console.log(req.body);

    const registeredUser = await User.register(user,password);
    
    req.login(registeredUser, (err) => {
        next(err);
    });

    res.status(201).json({
    success: true,
    user: {
        id: registeredUser._id,
        username: registeredUser.username,
        email: registeredUser.email
    }
});

    }catch(e){
            console.error(e);
            res.status(500).json({
            success: false,
            message: e.message
        });
    }
});


router.use(express.json());

// login lol.
router.post('/login',
  passport.authenticate('local', { failWithError: true }),
  (req, res) => {
    res.json({
      user: {
        id: req.user._id,
        username: req.user.username,
        email: req.user.email,
        createdAt: req.user.createdAt,
      },
    });
  },
  (err, req, res, next) => {
    res.status(401).json({ message: 'Invalid email or password.' });
  }
);

// logout
router.post('/logout', (req, res, next) => {
  req.logout((err) => {
    if (err) return next(err);
    res.status(200).json({ message: 'Logged out' });
  });
});

// tells us which user is logged in
router.get('/me', (req, res) => {
  if (!req.user) return res.status(401).json({ message: 'Not logged in' });

  res.status(200).json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      createdAt: req.user.createdAt,
    },
  });
});

// Will implement later.
router.post('/forgot-password', (req,res)=>{
    res.send("initiate password recovery");
});

// later
router.post('/change-password', (req,res)=>{
    res.send("changes password");
});

// later
router.post('/profile', (req,res)=>{
    res.send("update user's profile");
});

export default router;