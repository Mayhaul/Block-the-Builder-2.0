import express from 'express'
const router = express.Router();

router.get('/', (req,res)=>{
    res.send("Fetch user's projects");
});

router.get('/:projectId', (req,res)=>{
    res.send("fetch project details");
});

router.post('/:projectId', (req,res)=>{
    res.send("Delete project");
})

router.get('/:projectId/download', (req,res)=>{
    res.send("lets you download the project");
});

router.post('/:projectId/regenerate', (req,res)=>{
    res.send("Regenerate existing project");
});

export default router;