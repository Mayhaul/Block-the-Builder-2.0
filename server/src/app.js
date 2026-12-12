import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import session from "express-session";
import passport from "passport";
import LocalStrategy from 'passport-local'
import User from "./models/user.model.js";
import flash from "flash";

dotenv.config();

const app = express();



app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: {
        expires: Date.now() + 7 * 24 * 60 * 60 * 1000,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: true
    }
}))

app.use(flash());


app.use(passport.initialize());

app.use(passport.session());

passport.use(
    new LocalStrategy(
        { usernameField: 'email' },
        User.authenticate()
    )
);

// stores user related info in session while the session is valid.
passport.serializeUser(User.serializeUser());

// retrieves the user from the stored info in the session.
passport.deserializeUser(User.deserializeUser());



import routes from "./routes/index.js";



app.use(helmet());

app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:8001"],
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/", routes);

// Consistent JSON errors for the frontend API.
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'API route not found.' });
});

app.use((error, req, res, next) => {
    console.error('GLOBAL ERROR:', {
    message: error.message,
    code: error.code,
    status: error.response?.status,
    responseData: error.response?.data,
    stack: error.stack
});
    if (res.headersSent) return next(error);

    const status = Number(error.status || error.statusCode) || 500;
    res.status(status).json({
        success: false,
        message: status >= 500 ? 'Internal server error.' : error.message
    });
});

export { app };