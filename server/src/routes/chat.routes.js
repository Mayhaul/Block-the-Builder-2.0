import express from 'express'
const router = express.Router();


router.get('/', (req, res)=>{
    res.send("get user's conversations");
})

router.post('/',(req,res)=>{
    res.send("create a convo");
})

router.get('/:id', (req,res)=>{
    res.send("sending chat with that id");
})

router.post('/:id', (req,res)=>{
    res.send('delete that chat');
})

router.post('/messages', (req,res)=>{
    res.send('send message');
})

router.post('/regenerate', (req,res)=>{
    res.send('regenerate AI response');
})


router.post('/:id/specification', (req,res)=>{
    res.send('Save edited specification');
})


export default router;