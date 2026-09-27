import type { Request, Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "./auth.js";

function sanitizeBody(body: any): any {
    if (!body || typeof body !== "object") return body;
    const sensitiveKeys = new Set(["password", "token", "jwt", "secret", "authorization"]);
    if (Array.isArray(body)) {
        return body.map((item) => sanitizeBody(item));
    }
    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(body)) {
        if (sensitiveKeys.has(key.toLowerCase())) {
            sanitized[key] = "[REDACTED]";
        } else if (typeof value === "object" && value !== null) {
            sanitized[key] = sanitizeBody(value);
        } else {
            sanitized[key] = value;
        }
    }
    return sanitized;
}

export function errorLoggingMiddleware(
    err: any,
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const authReq = req as AuthenticatedRequest;
    const timestamp = new Date().toISOString();
    const statusCode = Number(err.status || err.statusCode) || 500;
    const clientIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
    const userIdentifier = authReq.userId ? `User: ${authReq.userId} (${authReq.userEmail || "no-email"})` : "Anonymous";

    console.error(`\n[${timestamp}] ERROR ${statusCode} ${req.method} ${req.originalUrl || req.url}`);
    console.error(`  Client IP: ${clientIp} | ${userIdentifier}`);
    if (req.body && Object.keys(req.body).length > 0) {
        try {
            const sanitized = sanitizeBody(req.body);
            const bodyStr = JSON.stringify(sanitized);
            console.error(`  Request Body: ${bodyStr.length > 500 ? bodyStr.slice(0, 500) + "... [truncated]" : bodyStr}`);
        } catch {
            console.error("  Request Body: [Unserializable]");
        }
    }
    if (err.code) {
        console.error(`  Error Code: ${err.code}`);
    }
    if (err.meta) {
        console.error(`  Prisma Meta:`, JSON.stringify(err.meta));
    }
    console.error(`  Message: ${err.message || err}`);
    if (err.stack) {
        console.error(`  Stack:\n${err.stack}`);
    }

    if (res.headersSent) {
        return next(err);
    }

    const isProduction = process.env.NODE_ENV === "production";
    res.status(statusCode).json({
        error: err.message || "Internal server error",
        ...(err.code ? { code: err.code } : {}),
        ...(!isProduction && err.stack ? { stack: err.stack } : {})
    });
}
