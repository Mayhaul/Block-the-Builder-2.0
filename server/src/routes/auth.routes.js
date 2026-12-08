import express from 'express'
const router = express.Router();
import User from '../models/user.model.js';

router.post('/register', async (req,res)=>{

    try{

        const {name,email,password} = req.body;
        
        const user = new User({
                username: name,
                email: email
        });

    console.log(req.body);

    const registeredUser = await User.register(user,password);

    res.send(registeredUser);

    }catch(e){

    }
});

router.post('/login', (req,res)=>{
    res.send("Login the user");
});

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