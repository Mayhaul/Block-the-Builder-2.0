import express from 'express'
const router = express.Router();


router.get('/', (req, res)=>{
    res.send("Hello! this is the chat page module")
})

router.get('/history', (req,res)=>{
    // hit the DB for chat history and send it back to react so it can render it in the sidebar.
})


export default router;