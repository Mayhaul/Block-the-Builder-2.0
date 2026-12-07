import connectDB from "./config/db.config.js";
import express from 'express';
import { app } from "./app.js";

connectDB().then(()=>{
        app.listen(8080, ()=>{
        console.log("Hello!");
    })
})