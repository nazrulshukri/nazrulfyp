import React from "react";
import {
  Bot, Clock, Database, Folder, Github, Globe, KeyRound, LineChart, Mail, MessageCircle, MonitorSmartphone, Headset,
  FlaskConical, Plane, Radar, Rocket, Search, ShieldCheck, Smartphone, Ticket, TrainFront, Users, Video, Wallet,
} from "lucide-react";

// Drawn like a cloud provider's reference diagram, with the services
// BookingFlex really uses. Positions are in the 1200 × 800 drawing.
const COLORS = { user: "#5f7589", web: "#7a4fd0", api: "#d9691e", data: "#2f7d32", out: "#c2357a", code: "#1f6fbf", time: "#1f8a8a" };

const GROUPS = [
  { x: 20, y: 20, w: 430, h: 145, name: "GitHub: the code", color: COLORS.code },
  { x: 20, y: 235, w: 150, h: 385, name: "People", color: COLORS.user },
  { x: 225, y: 215, w: 500, h: 565, name: "Vercel cloud", color: COLORS.api },
  { x: 395, y: 262, w: 312, h: 130, name: "Website", color: COLORS.web, inner: true },
  { x: 395, y: 412, w: 312, h: 350, name: "Backend: /api", color: COLORS.api, inner: true },
  { x: 800, y: 215, w: 380, h: 255, name: "MongoDB Atlas: the database", color: COLORS.data },
  { x: 800, y: 505, w: 380, h: 275, name: "Outside services", color: COLORS.out },
];
const NODES = [
  [95, 88, Github, "Code", "main branch", "code"],
  [235, 88, FlaskConical, "Tests", "GitHub Actions", "code"],
  [375, 88, Rocket, "Release", "after merge", "code"],
  [95, 300, MonitorSmartphone, "Travellers", "web browser", "user"],
  [95, 420, Smartphone, "iPhone app", "same website inside", "user"],
  [95, 540, ShieldCheck, "Admins", "/admin", "user"],
  [305, 420, Globe, "Global CDN", "fast everywhere", "web"],
  [305, 640, Clock, "Daily job", "9 am Malaysia", "time"],
  [475, 320, MonitorSmartphone, "React app", "pages and search", "web"],
  [627, 320, Folder, "Files", "images and logo", "web"],
  [475, 470, KeyRound, "Accounts", "login and roles", "api"],
  [627, 470, Ticket, "Bookings", "orders and PDF", "api"],
  [475, 575, MessageCircle, "Social", "friends and chat", "api"],
  [627, 575, Headset, "Customer service", "questions", "api"],
  [475, 680, LineChart, "Price compare", "real prices, limits", "api"],
  [627, 680, Radar, "Live travel", "trains and planes", "api"],
  [865, 280, Users, "Accounts", "users, admins", "data"],
  [990, 280, Ticket, "Bookings", "orders", "data"],
  [1115, 280, Database, "Social", "profiles, posts", "data"],
  [925, 390, Headset, "Questions", "supportcases", "data"],
  [1055, 390, LineChart, "Prices", "pricechecks", "data"],
  [850, 570, KeyRound, "Google login", "Firebase", "out"],
  [945, 570, Mail, "Email", "Gmail", "out"],
  [1040, 570, Video, "Meetings", "LiveKit", "out"],
  [1132, 570, Bot, "Flexi AI", "optional", "out"],
  [850, 690, TrainFront, "KTM trains", "data.gov.my", "out"],
  [945, 690, Plane, "Planes", "OpenSky, adsb.lol", "out"],
  [1040, 690, Search, "Real prices", "SerpApi", "out"],
  [1132, 690, Wallet, "Currency", "daily rates", "out"],
];
// Each arrow: path, number and where the number sits.
const EDGES = [
  { d: "M170 420H272", no: 1, at: [221, 420] },
  { d: "M338 405H366V327H391", no: 2, at: [366, 362] },
  { d: "M338 435H366V520H391", no: 3, at: [366, 480] },
  { d: "M707 480H760V342H796", no: 4, at: [760, 410] },
  { d: "M707 640H796", no: 5, at: [760, 640] },
  { d: "M338 640H391", no: 6, at: [364, 640] },
  { d: "M450 88H560V211", no: 7, at: [560, 140] },
  { d: "M124 88H204", plain: true },
  { d: "M264 88H344", plain: true },
];
const STEPS = [
  "A traveller or admin opens BookingFlex in a browser or the iPhone app.",
  "The nearest Vercel server sends the website, so it loads fast.",
  "Logging in, booking, chatting and asking for help all go to the backend.",
  "The backend checks who you are, then reads or saves in MongoDB Atlas.",
  "It asks outside services for email, Google login, live trains and real prices.",
  "Once a day a small job checks up to 3 watched prices.",
  "Every change is tested on GitHub, then goes live by itself after it's merged.",
];

function Node({ x, y, icon: Icon, label, sub, color }) {
  return (
    <g>
      <rect x={x - 23} y={y - 23} width="46" height="46" rx="9" fill={color} />
      <Icon x={x - 12} y={y - 12} width={24} height={24} color="#fff" strokeWidth={1.8} />
      <text className="am-label" x={x} y={y + 41}>
        {label}
      </text>
      <text className="am-sub" x={x} y={y + 56}>
        {sub}
      </text>
    </g>
  );
}

export default function ArchitectureMap() {
  return (
    <section className="ad-card">
      <div className="ad-card-head">
        <h2>BookingFlex cloud map</h2>
        <small>Follow the numbers</small>
      </div>
      <div className="am-scroll">
        <svg className="am" viewBox="0 0 1200 800" role="img" aria-label="Diagram of how BookingFlex works. The numbered steps are listed below.">
          <defs>
            <marker id="am-tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path className="am-arrow" d="M0 0L10 5L0 10Z" />
            </marker>
          </defs>
          {GROUPS.map((g) => (
            <g key={g.name} style={{ "--g": g.color }}>
              <rect className={`am-group ${g.inner ? "is-inner" : ""}`} x={g.x} y={g.y} width={g.w} height={g.h} rx="10" />
              {g.inner ? (
                <text className="am-inner-tag" x={g.x + 12} y={g.y + 20}>
                  {g.name}
                </text>
              ) : (
                <>
                  <rect x={g.x} y={g.y} width={g.name.length * 7.6 + 24} height="28" rx="8" fill={g.color} />
                  <text className="am-tag" x={g.x + 12} y={g.y + 19}>
                    {g.name}
                  </text>
                </>
              )}
            </g>
          ))}
          {EDGES.map((e) => (
            <path key={e.d} className="am-line" d={e.d} markerEnd="url(#am-tip)" />
          ))}
          {NODES.map(([x, y, icon, label, sub, tone]) => (
            <Node key={`${x}-${y}`} x={x} y={y} icon={icon} label={label} sub={sub} color={COLORS[tone]} />
          ))}
          {EDGES.filter((e) => e.no).map((e) => (
            <g key={e.no} className="am-no">
              <circle cx={e.at[0]} cy={e.at[1]} r="12" />
              <text x={e.at[0]} y={e.at[1] + 4.3}>
                {e.no}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <ol className="am-steps">
        {STEPS.map((text, i) => (
          <li key={text}>
            <b>{i + 1}</b> {text}
          </li>
        ))}
      </ol>
    </section>
  );
}
