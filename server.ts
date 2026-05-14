import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { createServer as createViteServer } from "vite";
import multer from "multer";
import path from "path";
import fs from "fs";
import os from "os";
import * as schema from './src/db/schema';
import { db } from './src/db/index';
import { eq } from 'drizzle-orm';

// Store on disk temporarily to allow up to 1GB files without crashing node's memory
const upload = multer({
  dest: os.tmpdir(),
  limits: {
    fileSize: 1024 * 1024 * 1024, // 1GB limit
  },
});

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Essential for Cloud Run / Proxies
  app.set("trust proxy", 1);

  // Security Middlewares
  app.use(helmet({
    contentSecurityPolicy: false, // For development and API
  }));
  app.use(cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  }));
  
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 1000, // limit each IP to 1000 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
    message: "Too many requests from this IP, please try again later",
    keyGenerator: (req) => {
      return req.ip || "unknown-ip";
    },
    validate: { xForwardedForHeader: false }, // Disable check since we handle it via trust proxy
  });
  app.use("/api/", limiter);

  // Middleware for parsing JSON
  app.use(express.json());

  // Health Check API
  app.get("/api/health", async (req, res) => {
    try {
      // Simple query to check DB
      await db.select().from(schema.appUsers).limit(1);
      res.json({ 
        status: "ok", 
        database: "connected",
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      res.status(500).json({ 
        status: "error", 
        database: "disconnected", 
        error: err.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  // Helper to ensure super admins exist
  async function syncUser(email: string) {
    const normalizedEmail = email.toLowerCase();
    const users = await db.select().from(schema.appUsers).where(eq(schema.appUsers.email, normalizedEmail));
    
    if (users.length > 0) return users[0];

    let newUser: any = null;
    if (normalizedEmail === 'admin@admin.com') {
      newUser = {
        id: 'admin',
        email: 'admin@admin.com',
        name: 'Super Admin',
        role: 'Admin',
        password: '123456',
        status: 'Active',
      };
    } else if (normalizedEmail === 'yahia1671999@gmail.com' || normalizedEmail === 'mohameed.yahia1@gmail.com') {
      newUser = {
        id: normalizedEmail,
        email: normalizedEmail,
        name: 'Admin',
        role: 'Admin',
        password: '123456',
        status: 'Active',
      };
    }

    if (newUser) {
      const inserted = await db.insert(schema.appUsers).values(newUser).returning();
      return inserted[0] || newUser;
    }
    return null;
  }

  // --- Auth Mock ---
  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Missing email or password" });

    try {
      const user = await syncUser(email);
      if (user) {
        if (user.password === password) {
          res.json(user);
        } else {
          res.status(401).json({ error: "كلمة المرور غير صحيحة" });
        }
      } else {
        res.status(404).json({ error: "المستخدم غير موجود" });
      }
    } catch (error) {
      console.error("Login Error:", error);
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    const email = req.query.email as string;
    if (!email) return res.status(401).json({ error: "Not logged in" });

    try {
      const user = await syncUser(email);
      if (user) {
        res.json(user);
      } else {
        res.status(404).json({ error: "User not found" });
      }
    } catch (error) {
      console.error("Auth check Error:", error);
      res.status(500).json({ error: "Auth check failed" });
    }
  });

  // --- Generic CRUD API Generator ---
  const entities = [
    { path: 'employees', table: schema.employees },
    { path: 'transactions', table: schema.transactions },
    { path: 'payroll-runs', table: schema.payrollRuns },
    { path: 'payrollRuns', table: schema.payrollRuns },
    { path: 'allowance-types', table: schema.allowanceTypes },
    { path: 'allowanceTypes', table: schema.allowanceTypes },
    { path: 'app-users', table: schema.appUsers },
    { path: 'users', table: schema.appUsers },
    { path: 'attendance-records', table: schema.attendanceRecords },
    { path: 'attendance', table: schema.attendanceRecords },
    { path: 'attendance-devices', table: schema.attendanceDevices },
    { path: 'attendanceDevices', table: schema.attendanceDevices },
    { path: 'attendance-shifts', table: schema.attendanceShifts },
    { path: 'attendanceShifts', table: schema.attendanceShifts },
    { path: 'absence-types', table: schema.absenceTypes },
    { path: 'absenceTypes', table: schema.absenceTypes },
    { path: 'absence-records', table: schema.absenceRecords },
    { path: 'absenceRecords', table: schema.absenceRecords },
    { path: 'mission-types', table: schema.missionTypes },
    { path: 'missionTypes', table: schema.missionTypes },
    { path: 'missions', table: schema.missions },
    { path: 'projects', table: schema.projects },
    { path: 'project-tasks', table: schema.projectTasks },
    { path: 'projectTasks', table: schema.projectTasks },
    { path: 'admin-departments', table: schema.adminDepartments },
    { path: 'adminDepartments', table: schema.adminDepartments },
    { path: 'leave-requests', table: schema.leaveRequests },
    { path: 'leaveRequests', table: schema.leaveRequests },
    { path: 'payroll-results', table: schema.payrollResults },
    { path: 'payrollResults', table: schema.payrollResults },
    { path: 'system-logs', table: schema.systemLogs },
    { path: 'systemLogs', table: schema.systemLogs },
    { path: 'app-files', table: schema.appFiles },
  ];

  entities.forEach(({ path: entityPath, table }) => {
    // List
    app.get(`/api/${entityPath}`, async (req, res) => {
      try {
        const results = await db.select().from(table as any);
        res.json(results);
      } catch (error: any) {
        console.error(`Error GET /api/${entityPath}:`, error);
        res.status(500).json({ error: error.message });
      }
    });

    // Create
    app.post(`/api/${entityPath}`, async (req, res) => {
      try {
        console.log(`Creating ${entityPath}:`, JSON.stringify(req.body).substring(0, 200));
        const result = await db.insert(table as any).values(req.body).returning();
        res.json(result[0]);
      } catch (error: any) {
        console.error(`Error POST /api/${entityPath}:`, error);
        res.status(500).json({ error: error.message });
      }
    });

    // Update
    app.put(`/api/${entityPath}/:id`, async (req, res) => {
      try {
        console.log(`Updating ${entityPath} ${req.params.id}`);
        const result = await db.update(table as any)
          .set(req.body)
          .where(eq((table as any).id, req.params.id))
          .returning();
        const resultsArray = Array.isArray(result) ? result : [];
        if (resultsArray.length === 0) {
          res.status(404).json({ error: "Record not found" });
        } else {
          res.json(resultsArray[0]);
        }
      } catch (error: any) {
        console.error(`Error PUT /api/${entityPath}/${req.params.id}:`, error);
        res.status(500).json({ error: error.message });
      }
    });

    // Delete
    app.delete(`/api/${entityPath}/:id`, async (req, res) => {
      try {
        console.log(`Deleting ${entityPath} ${req.params.id}`);
        await db.delete(table as any).where(eq((table as any).id, req.params.id));
        res.json({ success: true });
      } catch (error: any) {
        console.error(`Error DELETE /api/${entityPath}/${req.params.id}:`, error);
        res.status(500).json({ error: error.message });
      }
    });
  });

  app.post("/api/upload", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const fileId = Math.random().toString(36).substring(2, 15);
      const fileBuffer = fs.readFileSync(req.file.path);
      const fileData = fileBuffer.toString('base64');
      
      const newFile = {
        id: fileId,
        name: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        data: fileData,
      };

      await db.insert(schema.appFiles).values(newFile);

      // Clean up temp file
      fs.unlink(req.file.path, () => {});

      res.json({
        id: fileId,
        url: `/api/files/${fileId}`,
        name: req.file.originalname
      });
    } catch (error: any) {
      console.error("Upload error:", error);
      if (req.file?.path) fs.unlink(req.file.path, () => {});
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/files/:id", async (req, res) => {
    try {
      const results = await db.select().from(schema.appFiles).where(eq(schema.appFiles.id, req.params.id));
      const file = results[0];
      if (!file) return res.status(404).send("File not found");

      const buffer = Buffer.from(file.data || '', 'base64');
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.name)}"`);
      res.send(buffer);
    } catch (error: any) {
      console.error("File retrieval error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Catch unmatched API routes so they don't fall through to Vite SPA fallback
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: `API Route not found: ${req.method} ${req.path}` });
  });

  // Fallback API error handler (prevents Vite from serving HTML on API crashes)
  app.use("/api", (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Global API Error:", err);
    res.status(500).json({ error: err.message || "Internal Server Error" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve the built static files
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
