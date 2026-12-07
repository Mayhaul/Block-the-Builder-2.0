import express from 'express'

const router = express.Router();


router.get('/home', (req, res)=>{
    res.send("Hello! this is the home page module")
})

export default router;