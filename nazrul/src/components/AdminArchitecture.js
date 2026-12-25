import React, { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  CreditCard,
  Database,
  FileText,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  Mail,
  Newspaper,
  PiggyBank,
  Plane,
  Search,
  Server,
  ShieldCheck,
  Ticket,
  UserPlus,
  Users,
} from "lucide-react";
import { WORLD_AIRPORTS } from "../lib/airports";
import ArchitectureMap from "./ArchitectureMap";

/* A row of steps joined by arrows (stacks vertically on phones). */
function Flow({ steps }) {
  return (
    <ol className="ad-flow">
      {steps.map((s, i) => (
        <React.Fragment key={s.title}>
          <li className={`ad-flow-step ${s.tone ? `is-${s.tone}` : ""}`}>
            <span className="ad-flow-icon">
              <s.icon size={18} />
            </span>
            <b className="ad-flow-no">{i + 1}</b>
            <strong>{s.title}</strong>
            <p>{s.detail}</p>
            {s.tech && <code>{s.tech}</code>}
          </li>
          {i < steps.length - 1 && (
            <li className="ad-flow-arrow" aria-hidden="true">
              <ArrowRight className="is-h" size={18} />
              <ArrowDown className="is-v" size={18} />
            </li>
          )}
        </React.Fragment>
      ))}
    </ol>
  );
}

function Box({ icon: Icon, title, lines, tone }) {
  return (
    <div className={`ad-box ${tone ? `is-${tone}` : ""}`}>
      <strong>
        <Icon size={16} /> {title}
      </strong>
      <ul>
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}

function Notes({ items }) {
  return (
    <ul className="ad-notes">
      {items.map(([title, text]) => (
        <li key={title}>
          <strong>{title}</strong> {text}
        </li>
      ))}
    </ul>
  );
}

function SystemView() {
  return (
    <>
      <ArchitectureMap />
    </>
  );
}

function AuthView() {
  return (
    <>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Sign up</h2>
        </div>
        <Flow
          steps={[
            { icon: UserPlus, title: "Form", detail: "Name, email and password, with strength and match checks in the browser." },
            { icon: Server, title: "POST /signup", detail: "Email normalised and checked for duplicates (409 if taken)." },
            { icon: Lock, title: "Hash password", detail: "Stored only as a bcrypt hash, never in plain text.", tech: "bcrypt, cost 10" },
            { icon: Database, title: "Save user", detail: "New record in users (email is unique).", tone: "data" },
            { icon: KeyRound, title: "Session", detail: "Signed session token returned and kept in the browser.", tech: "JWT, 7 days" },
          ]}
        />
      </section>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Log in and every request after</h2>
        </div>
        <Flow
          steps={[
            { icon: KeyRound, title: "POST /signin", detail: "Password compared with the stored hash; same error for wrong email or password." },
            { icon: ShieldCheck, title: "Token", detail: "A new 7-day session token is issued." },
            { icon: Globe, title: "Requests", detail: "The app sends the token with each request.", tech: "Authorization: Bearer …" },
            { icon: Lock, title: "Check", detail: "authz.js verifies the token and the role: user, admin or super admin." },
          ]}
        />
      </section>
      <div className="ad-grid-2">
        <section className="ad-card">
          <div className="ad-card-head">
            <h2>Google sign-in</h2>
          </div>
          <Flow
            steps={[
              { icon: KeyRound, title: "Google popup", detail: "Firebase signs the user in with Google." },
              { icon: ShieldCheck, title: "Verify", detail: "The server checks Google's signature on the ID token.", tech: "/auth/firebase" },
              { icon: Database, title: "Account", detail: "Found or created, then a BookingFlex session token is issued.", tone: "data" },
            ]}
          />
        </section>
        <section className="ad-card">
          <div className="ad-card-head">
            <h2>Forgot password</h2>
          </div>
          <Flow
            steps={[
              { icon: Mail, title: "Request", detail: "Same reply whether or not the email exists, so accounts can't be guessed." },
              { icon: Mail, title: "Email link", detail: "A reset link valid for 1 hour is emailed.", tech: "JWT, purpose: reset" },
              { icon: Lock, title: "New password", detail: "Saved as a new hash; the link works only once." },
            ]}
          />
        </section>
      </div>
      <Notes
        items={[
          ["Roles:", "super admins come from SUPER_ADMIN_EMAILS (server setting); they add admins from the dashboard (admins collection)."],
          ["Safety lock:", "on the live site, anything that trusts a token stays off until JWT_SECRET is set, so tokens can't be forged."],
        ]}
      />
    </>
  );
}

function DashboardView() {
  return (
    <>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Traveller dashboard</h2>
          <small>/dashboard, signed in</small>
        </div>
        <div className="ad-box-grid ad-box-grid-5">
          <Box icon={Newspaper} title="Feed" tone="green" lines={["Text and photo posts", "Likes", "Me + friends"]} />
          <Box icon={Users} title="Profile" tone="green" lines={["Photo or character", "Work, education, certificates", "Interests, feeling, status"]} />
          <Box icon={UserPlus} title="Friends" tone="green" lines={["Add by @id or email", "Invite links", "Accept / decline"]} />
          <Box icon={PiggyBank} title="Trips & savings" tone="green" lines={["Budget and date", "Add / take out savings", "Monthly target"]} />
          <Box icon={Ticket} title="Bookings" tone="green" lines={["Flights, trains and hotels board", "Get-ready guide per trip"]} />
        </div>
        <div className="ad-arrow-row" aria-hidden="true">
          <ArrowDown size={20} />
        </div>
        <div className="ad-box-grid ad-box-grid-5">
          <Box icon={Server} title="/social API" lines={["Every call needs a session token", "Photos ≤ ~330 KB, JPG/PNG/WebP"]} />
          <Box icon={Database} title="profiles" tone="data" lines={["one per user (email)"]} />
          <Box icon={Database} title="friends + invites" tone="data" lines={["pending → accepted", "single-use invite tokens"]} />
          <Box icon={Database} title="posts" tone="data" lines={["author, text, image, likes"]} />
          <Box icon={Database} title="trips" tone="data" lines={["budget, deposits[]"]} />
        </div>
      </section>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Inviting a friend</h2>
        </div>
        <Flow
          steps={[
            { icon: UserPlus, title: "Add by @id or email", detail: "A member gets a friend request. Anyone else gets an invite link." },
            { icon: Mail, title: "Invite link", detail: "Shows who invited them; works before signing in.", tech: "/invite/:token" },
            { icon: KeyRound, title: "Join or sign in", detail: "The invite is remembered while they sign up or sign in." },
            { icon: Users, title: "Friends", detail: "They become friends and see each other's posts.", tone: "data" },
          ]}
        />
      </section>
      <Notes
        items={[
          ["Privacy:", "phone, age and relationship status can each be shown to everyone, friends or only the owner; the server removes hidden fields before sending a profile."],
          ["Ownership:", "people can only edit or delete their own posts and trips, and only friends can like a post."],
        ]}
      />
    </>
  );
}

function BookingView() {
  return (
    <>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>Booking a flight</h2>
          <small>Hotels and trains follow the same pattern</small>
        </div>
        <Flow
          steps={[
            { icon: Search, title: "Search", detail: `${WORLD_AIRPORTS.length.toLocaleString()} airports; dates, travellers, one way or return.` },
            { icon: Plane, title: "Results", detail: "Fares and times scaled to the real distance; filter and sort.", tech: "airports.js" },
            { icon: Users, title: "Travellers", detail: "Passenger details, seats and insurance." },
            { icon: CreditCard, title: "Payment", detail: "Card, FPX, e-wallet or PayPal (demo checkout; charged in MYR)." },
            { icon: Database, title: "Order saved", detail: "One record per booking; re-sends update it.", tech: "POST /orders", tone: "data" },
            { icon: FileText, title: "E-ticket", detail: "Boarding-pass PDF built and emailed.", tech: "pdf-lib + Gmail" },
          ]}
        />
      </section>
      <section className="ad-card">
        <div className="ad-card-head">
          <h2>After booking</h2>
        </div>
        <Flow
          steps={[
            { icon: Ticket, title: "Confirmation", detail: "Ticket page with QR, calendar file and download." },
            { icon: LayoutDashboard, title: "My trips & Track", detail: "Status timeline per booking; live trains and flights." },
            { icon: ShieldCheck, title: "Admin", detail: "Revenue, bookings, routes and prices update from orders.", tone: "data" },
          ]}
        />
      </section>
      <Notes
        items={[
          ["Fares:", "what travellers see is sample inventory; the admin price monitor compares them with real Google Flights and Hotels prices through SerpApi."],
          ["Money:", "all prices are stored in MYR and only converted for display."],
        ]}
      />
    </>
  );
}

const VIEWS = [
  ["system", "System", SystemView],
  ["auth", "Sign-up & login", AuthView],
  ["dashboard", "Dashboard", DashboardView],
  ["booking", "Booking", BookingView],
];

/** Architecture diagrams for walking clients and new developers through BookingFlex. */
export default function AdminArchitecture() {
  const [view, setView] = useState("system");
  const Current = VIEWS.find(([id]) => id === view)[2];
  return (
    <div className="ad-arch">
      <div className="ad-tabs ad-tabs-sm" role="tablist" aria-label="Architecture view">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? "is-on" : ""} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      <Current />
    </div>
  );
}
