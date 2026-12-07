import express from 'express'
const router = express.Router();

router.post('/register', (req,res)=>{
    res.send('registers the user');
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