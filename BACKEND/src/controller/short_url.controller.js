import { getShortUrl } from "../dao/short_url.js";
import { createShortUrlWithoutUser, createShortUrlWithUser } from "../services/short_url.service.js";
import wrapAsync from "../utils/tryCatchWrapper.js";
import { NotFoundError } from "../utils/errorHandler.js";

export const createShortUrl = wrapAsync(async (req, res) => {
    const data = req.body;
    let shortUrl;
    if (req.user) {
        shortUrl = await createShortUrlWithUser(data.url, req.user._id, data.slug);
    } else {
        shortUrl = await createShortUrlWithoutUser(data.url);
    }
    const base = String(process.env.APP_URL ?? "").replace(/\/$/, "");
    const assembled = `${base}/${shortUrl}`;
    res.status(200).json({ shortUrl: assembled });
});

export const redirectFromShortUrl = wrapAsync(async (req, res) => {
    const { id } = req.params;
    const url = await getShortUrl(id);
    if (!url) throw new NotFoundError("Short URL not found");
    res.redirect(url.full_url);
});

export const createCustomShortUrl = wrapAsync(async (req, res) => {
    const { url, slug } = req.body;
    const shortUrl = await createShortUrlWithoutUser(url, slug);
    const base = String(process.env.APP_URL ?? "").replace(/\/$/, "");
    const assembled = `${base}/${shortUrl}`;
    res.status(200).json({ shortUrl: assembled });
});