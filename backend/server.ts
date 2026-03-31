import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import rateLimit from "express-rate-limit";
import cors from "cors";
import validator from "validator";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json({ limit: '1mb' }));
  
  // CORS: Restrict to frontend domain
  const allowedOrigin = process.env.APP_URL || '*';
  app.use(cors({
    origin: allowedOrigin,
    methods: ['GET', 'POST'],
  }));

  // API Key Protection Middleware
  const apiKeyMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const apiKey = req.headers['x-api-key'];
    const expectedApiKey = process.env.BACKEND_API_KEY || 'supersecret123';
    
    // Skip API key check for health endpoint or static files
    if (req.path === '/api/health') return next();
    
    if (apiKey !== expectedApiKey) {
      return res.status(403).json({ error: "Forbidden: Invalid API Key" });
    }
    next();
  };

  // Apply API key protection to all /api routes except health
  app.use('/api', apiKeyMiddleware);

  // Rate limiting for all API requests
  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per window
    message: { error: "Too many requests from this IP, please try again later." },
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', apiLimiter);

  // Specific rate limiting for problem reporting
  const reportLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 10, // Limit each IP to 10 reports per window
    message: { error: "Too many reports from this IP, please try again later." },
  });

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Secure Problem Reporting Endpoint
  app.post("/api/report", reportLimiter, (req, res) => {
    const { description, code, timestamp, system } = req.body;

    // 1. Input Sanitization
    if (!description || typeof description !== 'string') {
      return res.status(400).json({ error: "Description is required." });
    }

    const sanitizedDescription = validator.escape(description.slice(0, 2000));
    const sanitizedCode = code ? validator.escape(String(code).slice(0, 10000)) : null;

    // 3. Log or Store the report (In a real app, send an email or store in a DB)
    console.log(`[PROBLEM REPORT] ${timestamp}`);
    console.log(`IP: ${req.ip}`);
    console.log(`Description: ${sanitizedDescription}`);
    if (system) {
      console.log(`System: ${JSON.stringify(system)}`);
    }
    if (sanitizedCode) {
      console.log(`Code Snippet Included (${sanitizedCode.length} chars)`);
    }

    // 4. Success Response
    res.json({ success: true, message: "Report received. Thank you for your feedback!" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      root: path.join(process.cwd(), 'frontend'),
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'frontend/dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
