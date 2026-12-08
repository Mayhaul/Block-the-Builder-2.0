import express from 'express'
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

router.post('/logout', (req,res)=>{
    res.send("Logout the user");
});

router.get('/me', (req,res)=>{
    res.send("Get authenticated user");
});

router.post('/forgot-password', (req,res)=>{
    res.send("initiate password recovery");
});

router.post('/change-password', (req,res)=>{
    res.send("changes password");
});

router.post('/', (req,res)=>{
    res.send("update user's profile");
});

export default router;