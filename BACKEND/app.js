import express from "express";
import { nanoid } from "nanoid";
import dotenv from "dotenv";
import connectDB from "./src/config/monogo.config.js";
import short_url from "./src/routes/short_url.route.js";
import user_routes from "./src/routes/user.routes.js";
import auth_routes from "./src/routes/auth.routes.js";
import { redirectFromShortUrl } from "./src/controller/short_url.controller.js";
import { errorHandler } from "./src/utils/errorHandler.js";
import cors from "cors";
import { attachUser } from "./src/utils/attachUser.js";
import cookieParser from "cookie-parser";

dotenv.config({ path: "./.env" });

const app = express();
const PORT = process.env.PORT || 3000;
const CLIENT_URL_RAW = process.env.CLIENT_URL || "http://localhost:5173";
const CLIENT_URLS = CLIENT_URL_RAW.split(",").map(url => url.trim());

app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const allowedList = [
            "http://localhost:5173",
            "http://localhost:5174",
            "http://localhost:5175",
            ...CLIENT_URLS
        ];
        const normalized = origin.endsWith("/") ? origin.slice(0, -1) : origin;
        if (allowedList.includes(normalized)) return callback(null, true);
        if (normalized.endsWith(".vercel.app")) return callback(null, true);
        return callback(new Error("Not allowed by CORS"), false);
    },
    credentials: true,
    optionsSuccessStatus: 204
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(attachUser);

app.use("/api/user", user_routes);
app.use("/api/auth", auth_routes);
app.use("/api/create", short_url);
app.get("/:id", redirectFromShortUrl);

app.use(errorHandler);

app.listen(PORT, () => {
    connectDB();
    console.log(`Server is running on http://localhost:${PORT}`);
});

