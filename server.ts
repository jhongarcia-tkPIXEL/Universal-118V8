import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface Attendee {
  id: string;
  name: string;
  shiftId: string;
  guests: number;
  timestamp: string;
}

interface Shift {
  id: string;
  name: string;
  limit: number;
  currentCount: number;
}

// In-memory store (Reset on restart)
let attendees: Attendee[] = [];
let shifts: Shift[] = [
  { id: "1TK", name: "7 a 8 p.m.", limit: 60, currentCount: 0 },
  { id: "2TK", name: "8 a 9 p.m.", limit: 60, currentCount: 0 },
];

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/shifts", (req, res) => {
    res.json(shifts);
  });

  app.get("/api/attendees", (req, res) => {
    const secret = req.headers["x-access-code"];
    if (secret !== "118") {
      return res.status(403).json({ error: "Access denied" });
    }
    res.json(attendees);
  });

  app.post("/api/register", (req, res) => {
    const { name, shiftId, guests } = req.body;

    if (!name || !shiftId || guests === undefined) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const shiftIndex = shifts.findIndex(s => s.id === shiftId);
    if (shiftIndex === -1) {
      return res.status(404).json({ error: "Shift not found" });
    }

    const shift = shifts[shiftIndex];
    const totalNewPeople = 1 + guests;

    if (shift.currentCount + totalNewPeople > shift.limit) {
      return res.status(400).json({ error: "Shift is full or limit reached" });
    }

    const newAttendee: Attendee = {
      id: Math.random().toString(36).substring(7),
      name,
      shiftId,
      guests,
      timestamp: new Date().toISOString(),
    };

    attendees.push(newAttendee);
    shifts[shiftIndex].currentCount += totalNewPeople;

    res.status(201).json(newAttendee);
  });

  // Admin: Delete attendee
  app.delete("/api/attendees/:id", (req, res) => {
    const secret = req.headers["x-access-code"];
    if (secret !== "118") return res.status(403).json({ error: "Forbidden" });

    const id = req.params.id;
    const index = attendees.findIndex(a => a.id === id);
    
    if (index !== -1) {
      const removed = attendees[index];
      // Adjust shift count
      const shiftIndex = shifts.findIndex(s => s.id === removed.shiftId);
      if (shiftIndex !== -1) {
        shifts[shiftIndex].currentCount -= (1 + removed.guests);
      }
      attendees.splice(index, 1);
      return res.json({ success: true });
    }
    res.status(404).json({ error: "Not found" });
  });

  // Admin: Update attendee
  app.put("/api/attendees/:id", (req, res) => {
    const secret = req.headers["x-access-code"];
    if (secret !== "118") return res.status(403).json({ error: "Forbidden" });

    const id = req.params.id;
    const { name, guests } = req.body;
    const index = attendees.findIndex(a => a.id === id);

    if (index !== -1) {
      const old = attendees[index];
      const shiftIndex = shifts.findIndex(s => s.id === old.shiftId);
      
      if (shiftIndex !== -1) {
        // Adjust counts
        shifts[shiftIndex].currentCount -= (1 + old.guests);
        shifts[shiftIndex].currentCount += (1 + guests);
      }
      
      attendees[index] = { ...old, name, guests };
      return res.json(attendees[index]);
    }
    res.status(404).json({ error: "Not found" });
  });

  // Express serves static files and Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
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
