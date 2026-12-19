const COMPLAINTS_KEY = "campusfix_demo_complaints";
const USERS_KEY = "campusfix_demo_users";

export const CATEGORIES = [
  "Wi-Fi/Network",
  "Electrical",
  "Plumbing",
  "Classroom",
  "Hostel",
  "Canteen",
  "Other",
];

export const STATUSES = ["Pending", "In Progress", "Resolved"];
export const PRIORITIES = ["Low", "Medium", "High"];

const SEED_COMPLAINTS = [
  {
    _id: "cmp-101",
    title: "Wi-Fi access point offline in CS Lab",
    description:
      "SSID CampusNet-5G drops every 5 minutes near the back rows. Unable to access lab portal during practical sessions.",
    category: "Wi-Fi/Network",
    location: "Block B, Room 204",
    priority: "High",
    status: "In Progress",
    studentName: "Aarav Sharma",
    department: "Computer Science",
    createdAt: "2026-12-16T09:30:00.000Z",
    photoUrl: null,
  },
  {
    _id: "cmp-102",
    title: "Ceiling fan regulator sparking",
    description:
      "The second fan from the window makes a buzzing sound and the regulator sparks when switched above speed 3.",
    category: "Electrical",
    location: "Academic Block A, Room 112",
    priority: "High",
    status: "Pending",
    studentName: "Aarav Sharma",
    department: "Computer Science",
    createdAt: "2026-12-17T08:15:00.000Z",
    photoUrl: null,
  },
  {
    _id: "cmp-103",
    title: "Water cooler tap leaking continuously",
    description:
      "Cold water tap on the ground floor corridor is dripping nonstop and flooding the floor near the stairs.",
    category: "Plumbing",
    location: "Hostel 2, Ground Floor",
    priority: "Medium",
    status: "Pending",
    studentName: "Sneha Kulkarni",
    department: "Mechanical",
    createdAt: "2026-12-15T14:20:00.000Z",
    photoUrl: null,
  },
  {
    _id: "cmp-104",
    title: "Projector HDMI cable damaged",
    description:
      "The podium HDMI cable only works if held at an angle; display flickers pink during lectures.",
    category: "Classroom",
    location: "Main Building, Seminar Hall 1",
    priority: "Low",
    status: "Resolved",
    studentName: "Aarav Sharma",
    department: "Computer Science",
    createdAt: "2026-12-12T11:00:00.000Z",
    photoUrl: null,
  },
];

export const isBackendUnavailable = (err) =>
  !err?.response && (err?.code === "ERR_NETWORK" || err?.code === "ECONNABORTED" || err?.message === "Network Error");

function readComplaints() {
  const raw = localStorage.getItem(COMPLAINTS_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      // fall through to seed
    }
  }
  localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(SEED_COMPLAINTS));
  return SEED_COMPLAINTS;
}

function writeComplaints(list) {
  localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(list));
}

export function getDemoComplaints(user) {
  const all = readComplaints();
  if (!user || user.role === "admin") return all;
  // Show seeded items for demo student or items submitted by the current user
  return all.filter(
    (c) => c.studentEmail === user.email || (!c.studentEmail && c.studentName === "Aarav Sharma") || user.id === "demo-student"
  );
}

export function getAllDemoComplaints() {
  return readComplaints();
}

function fileToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export async function createDemoComplaint(form, photoFile, user) {
  const photoUrl = await fileToDataUrl(photoFile);
  const newItem = {
    _id: `cmp-${Date.now()}`,
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    location: form.location.trim(),
    priority: form.priority,
    status: "Pending",
    studentName: user?.name || "Student",
    studentEmail: user?.email || "",
    department: user?.department || "General",
    createdAt: new Date().toISOString(),
    photoUrl,
  };
  const updated = [newItem, ...readComplaints()];
  writeComplaints(updated);
  return newItem;
}

export function updateDemoComplaintStatus(id, status) {
  const updated = readComplaints().map((c) => (c._id === id ? { ...c, status } : c));
  writeComplaints(updated);
  return updated;
}

export function deleteDemoComplaint(id) {
  const updated = readComplaints().filter((c) => c._id !== id);
  writeComplaints(updated);
  return updated;
}

export function mockLoginUser(email, password) {
  if (!email || password.length < 6) {
    throw new Error("Enter a valid email and at least 6 characters.");
  }
  const savedUsers = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  const found = savedUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
  const user = found || {
    id: "demo-student",
    name: email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
    email,
    department: "Computer Science",
    role: email.toLowerCase().includes("admin") ? "admin" : "student",
  };
  return { token: "demo-jwt-token", user };
}

export function mockRegisterUser(form) {
  const savedUsers = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  const user = {
    id: `user-${Date.now()}`,
    name: form.name.trim(),
    email: form.email.trim(),
    department: form.department.trim(),
    role: form.role || "student",
  };
  const nextUsers = [user, ...savedUsers.filter((u) => u.email !== user.email)];
  localStorage.setItem(USERS_KEY, JSON.stringify(nextUsers));
  return { token: "demo-jwt-token", user };
}
