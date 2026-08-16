import { generateNanoId } from "../utils/helper.js";
import { getCustomShortUrl, saveShortUrl } from "../dao/short_url.js";
import { BadRequestError, ConflictError } from "../utils/errorHandler.js";

const isValidUrl = (urlString) => {
    try {
        const url = new URL(urlString);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch (_) {
        return false;
    }
};

export const createShortUrlWithoutUser = async (url, slug = null) => {
    if (!url || !isValidUrl(url)) {
        throw new BadRequestError("Valid URL is required");
    }

    if (slug) {
        const exists = await getCustomShortUrl(slug);
        if (exists) throw new ConflictError("This custom url already exists");
        await saveShortUrl(slug, url);
        return slug;
    }

    let attempts = 0;
    while (attempts < 5) {
        const shortUrl = generateNanoId(7);
        if (!shortUrl) throw new Error("Short URL not generated");
        const exists = await getCustomShortUrl(shortUrl);
        if (!exists) {
            await saveShortUrl(shortUrl, url);
            return shortUrl;
        }
        attempts++;
    }
    throw new Error("Failed to generate unique short URL");
};

export const createShortUrlWithUser = async (url, userId, slug = null) => {
    if (!url || !isValidUrl(url)) {
        throw new BadRequestError("Valid URL is required");
    }

    let shortUrl = slug || generateNanoId(7);

    if (slug) {
        const exists = await getCustomShortUrl(slug);
        if (exists) throw new ConflictError("This custom url already exists");
    } else {
        let attempts = 0;
        while (attempts < 5) {
            const candidate = generateNanoId(7);
            const exists = await getCustomShortUrl(candidate);
            if (!exists) {
                shortUrl = candidate;
                break;
            }
            attempts++;
            if (attempts >= 5) throw new Error("Failed to generate unique short URL");
        }
    }

    await saveShortUrl(shortUrl, url, userId);
    return shortUrl;
};