import express from "express";
import session from "express-session";
import passport from "passport";
import {
  authenticationDeserialize,
  authenticationSerialize,
  strategy,
} from "./db/authentication.ts";

//Routers
import MainRouter from "./routers/MainRouter.ts";

//Serialization + local Strategy
passport.use(strategy);
const app = express();

passport.serializeUser(authenticationSerialize);
passport.deserializeUser(authenticationDeserialize);

//Session
app.use(express.urlencoded({ extended: false }));

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  throw new Error("SESSION_SECRET is required");
}

app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 24, // 24 hours
    },
  }),
);
app.use(passport.initialize());
app.use(passport.session());

// "/" Home page
// "/log-in" login page
// "/sign-up" sign up page
// "/:username" brings up the user's files (ONLY allow the user)
// /{*random} brings error 404 page

app.use("/", MainRouter);

app.listen(3000, (error) => {
  if (error) {
    console.log(error);
  }
  console.log("app listening on port 3000!");
});
