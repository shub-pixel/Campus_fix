import bcrypt from "bcrypt";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";

let mongoServer;
let app;
let connectDB;
let disconnectDB;
let User;
let Complaint;
let Notification;

const PASSWORD = "Password123";

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  process.env.NODE_ENV = "test";
  process.env.PORT = "5001";
  process.env.MONGO_URI = uri;
  process.env.JWT_SECRET = "test-super-secret-jwt-key-32-chars-minimum";
  process.env.JWT_EXPIRES_IN = "1d";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";

  ({ default: app } = await import("../app.js"));
  ({ connectDB, disconnectDB } = await import("../config/db.js"));
  ({ User } = await import("../models/User.js"));
  ({ Complaint } = await import("../models/Complaint.js"));
  ({ Notification } = await import("../models/Notification.js"));

  await connectDB(uri);
}, 60000);

afterAll(async () => {
  if (disconnectDB) await disconnectDB();
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Complaint.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

async function registerStudent(email, name = "Test Student") {
  const res = await request(app).post("/api/auth/register").send({
    name,
    email,
    password: PASSWORD,
    department: "Computer Science",
  });
  expect(res.status).toBe(201);
  return res.body;
}

async function createSeededUser({ email, role, name = "Seeded User", isActive = true }) {
  const password = await bcrypt.hash(PASSWORD, 4);
  const user = await User.create({
    name,
    email,
    password,
    department: "Administration",
    role,
    isActive,
  });
  const loginRes = await request(app).post("/api/auth/login").send({
    email,
    password: PASSWORD,
  });
  return { user, token: loginRes.body.token };
}

describe("CampusFix Security & API Tests", () => {
  test("0. Health endpoint responds without auth", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  test("1. IDOR prevention: a student cannot read or feedback another student's complaint (returns 404)", async () => {
    const alice = await registerStudent("alice@campus.edu", "Alice");
    const bob = await registerStudent("bob@campus.edu", "Bob");

    const createRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${alice.token}`)
      .send({
        title: "Broken lab switch",
        description: "Switch on wall near row 3 is sparking.",
        category: "Electrical",
        location: "Block A, Room 101",
        priority: "High",
      });
    expect(createRes.status).toBe(201);
    const complaintId = createRes.body.complaint._id;

    // Bob attempts to read Alice's complaint
    const readRes = await request(app)
      .get(`/api/complaints/${complaintId}`)
      .set("Authorization", `Bearer ${bob.token}`);
    expect(readRes.status).toBe(404);

    // Bob attempts to submit feedback on Alice's complaint
    const feedbackRes = await request(app)
      .post(`/api/complaints/${complaintId}/feedback`)
      .set("Authorization", `Bearer ${bob.token}`)
      .send({ rating: 5, comment: "Nice" });
    expect(feedbackRes.status).toBe(404);
  });

  test("2. Privilege escalation prevention: a student cannot register as admin", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Mallory",
      email: "mallory@campus.edu",
      password: PASSWORD,
      department: "CSE",
      role: "admin",
    });

    expect(res.status).toBe(400);
    const userInDb = await User.findOne({ email: "mallory@campus.edu" });
    expect(userInDb).toBeNull();
  });

  test("3. RBAC enforcement: a student cannot call admin or staff routes", async () => {
    const student = await registerStudent("student1@campus.edu");
    const fakeId = new mongoose.Types.ObjectId().toString();

    const statsRes = await request(app)
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${student.token}`);
    expect(statsRes.status).toBe(403);

    const staffListRes = await request(app)
      .get("/api/admin/staff")
      .set("Authorization", `Bearer ${student.token}`);
    expect(staffListRes.status).toBe(403);

    const createStaffRes = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        name: "Fake Staff",
        email: "fakestaff@campus.edu",
        password: PASSWORD,
        department: "Maintenance",
      });
    expect(createStaffRes.status).toBe(403);

    const listAllRes = await request(app)
      .get("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`);
    expect(listAllRes.status).toBe(403);

    const assignRes = await request(app)
      .patch(`/api/complaints/${fakeId}/assign`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ staffId: fakeId });
    expect(assignRes.status).toBe(403);
  });

  test("4. Status workflow enforcement: invalid transitions are rejected, valid transitions succeed and notify", async () => {
    const student = await registerStudent("workflow@campus.edu");
    const admin = await createSeededUser({ email: "admin@campus.edu", role: "admin" });
    const staff = await createSeededUser({ email: "staff@campus.edu", role: "staff" });

    const createRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        title: "Leaking hostel pipe",
        description: "Pipe under sink on 2nd floor is leaking continuously.",
        category: "Plumbing",
        location: "Hostel 1",
      });
    const complaintId = createRes.body.complaint._id;

    // Assign to staff
    const assignRes = await request(app)
      .patch(`/api/complaints/${complaintId}/assign`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ staffId: String(staff.user._id) });
    expect(assignRes.status).toBe(200);

    // Invalid jump: Pending -> Resolved directly must fail
    const skipRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set("Authorization", `Bearer ${staff.token}`)
      .send({ status: "Resolved", resolutionNotes: "Fixed it" });
    expect(skipRes.status).toBe(400);

    // Valid transition: Pending -> In Progress
    const inProgressRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set("Authorization", `Bearer ${staff.token}`)
      .send({ status: "In Progress", resolutionNotes: "Technician dispatched" });
    expect(inProgressRes.status).toBe(200);
    expect(inProgressRes.body.complaint.status).toBe("In Progress");

    // Resolved without resolutionNotes must fail
    const missingNotesRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set("Authorization", `Bearer ${staff.token}`)
      .send({ status: "Resolved" });
    expect(missingNotesRes.status).toBe(400);

    // Valid transition: In Progress -> Resolved with resolutionNotes
    const resolvedRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set("Authorization", `Bearer ${staff.token}`)
      .send({ status: "Resolved", resolutionNotes: "Replaced damaged valve" });
    expect(resolvedRes.status).toBe(200);
    expect(resolvedRes.body.complaint.status).toBe("Resolved");
    expect(resolvedRes.body.complaint.statusHistory).toHaveLength(3);

    // Invalid backwards transition: Resolved -> In Progress must fail
    const backwardsRes = await request(app)
      .patch(`/api/complaints/${complaintId}/status`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ status: "In Progress" });
    expect(backwardsRes.status).toBe(400);

    // Student received notifications
    const notifRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${student.token}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.notifications.length).toBe(2);
  });

  test("5. NoSQL injection payload on login fails safely", async () => {
    await registerStudent("target@campus.edu");

    const res = await request(app)
      .post("/api/auth/login")
      .send({
        email: { $gt: "" },
        password: PASSWORD,
      });

    expect(res.status).toBe(400);
    expect(res.body.token).toBeUndefined();
  });

  test("6. Non-image file upload disguised as .jpg is rejected via magic bytes", async () => {
    const student = await registerStudent("uploader@campus.edu");
    const fakeJpgBuffer = Buffer.from("#!/bin/sh\necho malicious script\n", "utf8");

    const res = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .field("title", "Fake image test")
      .field("description", "Testing magic byte validation against fake image.")
      .field("category", "Other")
      .field("location", "Main Gate")
      .attach("photo", fakeJpgBuffer, {
        filename: "exploit.jpg",
        contentType: "image/jpeg",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/JPEG, PNG, or WEBP/i);
  });

  test("7. Account lockout engages after 5 failed login attempts", async () => {
    await registerStudent("locked@campus.edu");

    for (let i = 0; i < 5; i += 1) {
      const failRes = await request(app).post("/api/auth/login").send({
        email: "locked@campus.edu",
        password: "WrongPassword99",
      });
      expect(failRes.status).toBe(401);
      expect(failRes.body.message).toBe("Invalid credentials");
    }

    // Even with the correct password, the 6th attempt must be blocked with 423 Locked
    const lockedRes = await request(app).post("/api/auth/login").send({
      email: "locked@campus.edu",
      password: PASSWORD,
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.token).toBeUndefined();
  });

  test("8. XSS sanitization strips script tags and deactivated users' tokens are rejected", async () => {
    const student = await registerStudent("xss@campus.edu");

    const createRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        title: '<script>alert("xss")</script>Broken Projector',
        description: '<img src=x onerror="alert(1)">Projector lens cracked in hall.',
        category: "Classroom",
        location: "Seminar Hall 1",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.complaint.title).toBe("Broken Projector");
    expect(createRes.body.complaint.description).not.toContain("onerror");

    // Deactivate user in DB and verify existing JWT is rejected immediately
    await User.updateOne({ _id: student.user.id }, { $set: { isActive: false } });
    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${student.token}`);
    expect(meRes.status).toBe(401);
  });

  test("9. Admin stats, staff creation, single-use feedback, query injection block, CORS, and 10kb JSON limit", async () => {
    const student = await registerStudent("fb@campus.edu", "Feedback Student");
    const admin = await createSeededUser({ email: "admin2@campus.edu", role: "admin" });

    // Admin creates a staff user
    const createStaffRes = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        name: "Staff One",
        email: "staffone@campus.edu",
        password: PASSWORD,
        department: "IT",
      });
    expect(createStaffRes.status).toBe(201);
    expect(createStaffRes.body.user.role).toBe("staff");

    const staffListRes = await request(app)
      .get("/api/admin/staff")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(staffListRes.status).toBe(200);
    expect(staffListRes.body.staff.length).toBe(1);

    // Student creates complaint, admin moves it Pending -> In Progress -> Resolved
    const cRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        title: "Broken bench",
        description: "Bench leg snapped in lecture room 3.",
        category: "Classroom",
        location: "Block C, Room 3",
      });
    const cid = cRes.body.complaint._id;

    // Feedback before Resolved must fail
    const earlyFb = await request(app)
      .post(`/api/complaints/${cid}/feedback`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ rating: 4 });
    expect(earlyFb.status).toBe(400);

    await request(app)
      .patch(`/api/complaints/${cid}/status`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ status: "In Progress" });
    await request(app)
      .patch(`/api/complaints/${cid}/status`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ status: "Resolved", resolutionNotes: "Replaced bench leg" });

    // Feedback once succeeds, second time returns 409
    const fb1 = await request(app)
      .post(`/api/complaints/${cid}/feedback`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ rating: 5, comment: "Great work" });
    expect(fb1.status).toBe(200);

    const fb2 = await request(app)
      .post(`/api/complaints/${cid}/feedback`)
      .set("Authorization", `Bearer ${student.token}`)
      .send({ rating: 1 });
    expect(fb2.status).toBe(409);

    // Admin stats reflect resolved complaint
    const statsRes = await request(app)
      .get("/api/admin/stats")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.total).toBe(1);
    expect(statsRes.body.resolutionRate).toBe(100);

    // Query injection rejected
    const queryInj = await request(app)
      .get("/api/complaints?status[$ne]=Pending")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(queryInj.status).toBe(400);

    // Untrusted CORS origin rejected
    const corsRes = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.com");
    expect(corsRes.status).toBe(403);

    // JSON body > 10kb rejected
    const bigRes = await request(app)
      .post("/api/auth/login")
      .send({ email: "a@b.com", password: "x".repeat(12000) });
    expect(bigRes.status).toBe(413);
  });

  test("10. Duplicate email returns 409, >5MB file rejected with 400, and notifications mark-read works", async () => {
    const student = await registerStudent("dup@campus.edu", "Dup Student");
    const admin = await createSeededUser({ email: "admin3@campus.edu", role: "admin" });

    // Duplicate registration rejected with 409
    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Dup Two",
      email: "dup@campus.edu",
      password: PASSWORD,
      department: "ECE",
    });
    expect(dupRes.status).toBe(409);

    // Oversized file (>5 MB) rejected by Multer
    const bigFile = Buffer.alloc(5 * 1024 * 1024 + 100, 0x89);
    const bigUploadRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .field("title", "Oversized photo test")
      .field("description", "Verifying server-side 5MB file size limit.")
      .field("category", "Other")
      .field("location", "Block D")
      .attach("photo", bigFile, { filename: "big.png", contentType: "image/png" });
    expect(bigUploadRes.status).toBe(400);

    // Create complaint, transition to In Progress, verify notification mark-read
    const cRes = await request(app)
      .post("/api/complaints")
      .set("Authorization", `Bearer ${student.token}`)
      .send({
        title: "Water tap issue",
        description: "Tap handle loose in hostel ground floor.",
        category: "Plumbing",
        location: "Hostel 3",
      });
    const cid = cRes.body.complaint._id;

    await request(app)
      .patch(`/api/complaints/${cid}/status`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ status: "In Progress", resolutionNotes: "Assigned plumber" });

    const notifsRes = await request(app)
      .get("/api/notifications")
      .set("Authorization", `Bearer ${student.token}`);
    expect(notifsRes.status).toBe(200);
    expect(notifsRes.body.notifications).toHaveLength(1);
    const nid = notifsRes.body.notifications[0]._id;

    const readRes = await request(app)
      .patch(`/api/notifications/${nid}/read`)
      .set("Authorization", `Bearer ${student.token}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.notification.isRead).toBe(true);

    const readAllRes = await request(app)
      .patch("/api/notifications/read-all")
      .set("Authorization", `Bearer ${student.token}`);
    expect(readAllRes.status).toBe(200);
  });
});
