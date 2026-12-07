import express from 'express';
const app = express();
import path from "path";
import { fileURLToPath } from "url";
import routes from './routes/index.js'; 
import dotenv from 'dotenv'

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config();

// app.set('view engine', 'ejs');
// app.set('views', path.join(__dirname,'views'));

// app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "public")));
// ---------------- MIDDLEWARES ----------------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));







// let the modules handle it
app.use('/', routes);

export {app};