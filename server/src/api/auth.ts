import { Router } from "express";
import type { Response } from "express";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import prisma from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import type { AuthenticatedRequest } from "../middleware/auth.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "synapz-flashcards-super-secret-jwt-key-2026";

function generateToken(userId: string, email: string) {
    return jwt.sign({ userId, email }, JWT_SECRET, { expiresIn: "30d" });
}

router.post("/register", async (req, res) => {
    try {
        const { displayName, email, password } = req.body;

        if (!email || !email.trim()) {
            return res.status(400).json({ error: "Email address is required" });
        }
        if (!password || password.length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters long" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const existingUser = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        if (existingUser) {
            return res.status(400).json({ error: "An account with this email already exists" });
        }

        const passwordHash = await argon2.hash(password);
        const user = await prisma.user.create({
            data: {
                email: normalizedEmail,
                passwordHash,
                displayName: displayName?.trim() || normalizedEmail.split("@")[0]
            }
        });

        const token = generateToken(user.id, user.email);

        res.status(201).json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to register account" });
    }
});

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail }
        });

        if (!user) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const isValidPassword = await argon2.verify(user.passwordHash, password);
        if (!isValidPassword) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        const token = generateToken(user.id, user.email);

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to log in" });
    }
});

router.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.userId) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        const user = await prisma.user.findUnique({
            where: { id: req.userId }
        });

        if (!user) {
            return res.status(404).json({ error: "User profile not found" });
        }

        res.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                displayName: user.displayName
            }
        });
    } catch (error: any) {
        res.status(500).json({ error: error.message || "Failed to fetch user profile" });
    }
});

export default router;
