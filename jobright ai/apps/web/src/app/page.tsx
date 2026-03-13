"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Stage = "SAVED" | "APPLIED" | "INTERVIEW" | "OFFER" | "REJECTED";
type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
type InterviewType = "PHONE" | "TECHNICAL" | "HM" | "FINAL" | "ONSITE" | "OTHER";

type SessionUser = {
  id: string;
  email: string;
  name: string | null;
  tier: "FREE" | "TURBO";
};

type Session = {
  token: string;
  user: SessionUser;
};

type Entitlements = {
  tier: "FREE" | "TURBO";
  credits: number;
  limits: {
    dailyTailorRuns: number;
    agentMessagesPerDay: number;
    savedJobsLimit: number;
  };
  usage: {
    todayTailorRuns: number;
    remainingTailorRuns: number;
  };
  subscription: {
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
};

type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  sourceUrl: string;
  description: string;
  source: string;
  stage: Stage;
  createdAt: string;
};

type JobListResult = {
  items: Job[];
  total: number;
  page: number;
  pageSize: number;
};

type TailoringItem = {
  id: string;
  targetRole: string | null;
  outputText: string;
  creditsUsed: number;
  createdAt: string;
  savedJob?: {
    id: string;
    title: string;
    company: string | null;
  } | null;
};

type TailoringHistory = {
  items: TailoringItem[];
  total: number;
  page: number;
  pageSize: number;
};

type AgentResponse = {
  mode: string;
  reply: string;
};

type JobNote = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
};

type JobTask = {
  id: string;
  title: string;
  status: TaskStatus;
  dueAt: string | null;
  savedJob?: {
    id: string;
    title: string;
    company: string | null;
  } | null;
  createdAt: string;
};

type InterviewItem = {
  id: string;
  interviewType: InterviewType;
  scheduledAt: string;
  mode: string | null;
  notes: string | null;
  savedJob?: {
    id: string;
    title: string;
    company: string | null;
  } | null;
};

type ReminderSettings = {
  timezone: string;
  digestHour: number;
  emailReminders: boolean;
};

type ReminderFeedItem = {
  id: string;
  kind: "TASK_DUE" | "INTERVIEW_UPCOMING" | "DAILY_DIGEST";
  status: "QUEUED" | "SENT" | "FAILED";
  subject: string;
  body: string;
  scheduledFor: string;
  sentAt: string | null;
  createdAt: string;
};

type OutboxItem = {
  id: string;
  toEmail: string;
  subject: string;
  status: "QUEUED" | "SENT" | "FAILED";
  error: string | null;
  createdAt: string;
  sentAt: string | null;
};

type AuthMode = "login" | "register";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001/api";
const TOKEN_STORAGE_KEY = "jobright_token";
const STAGE_OPTIONS: Stage[] = ["SAVED", "APPLIED", "INTERVIEW", "OFFER", "REJECTED"];
const TASK_STATUS_OPTIONS: TaskStatus[] = ["TODO", "IN_PROGRESS", "DONE"];
const INTERVIEW_OPTIONS: InterviewType[] = ["PHONE", "TECHNICAL", "HM", "FINAL", "ONSITE", "OTHER"];

export default function Page() {
  const [authMode, setAuthMode] = useState<AuthMode>("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [session, setSession] = useState<Session | null>(null);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [jobsResult, setJobsResult] = useState<JobListResult>({ items: [], total: 0, page: 1, pageSize: 20 });
  const [history, setHistory] = useState<TailoringHistory>({ items: [], total: 0, page: 1, pageSize: 5 });

  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tokenCopied, setTokenCopied] = useState(false);
  const [busyStageJobId, setBusyStageJobId] = useState<string | null>(null);

  const [jobTitle, setJobTitle] = useState("");
  const [jobCompany, setJobCompany] = useState("");
  const [jobLocation, setJobLocation] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [jobSaving, setJobSaving] = useState(false);

  const [searchQ, setSearchQ] = useState("");
  const [searchCompany, setSearchCompany] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [searchStage, setSearchStage] = useState<"" | Stage>("");
  const [searching, setSearching] = useState(false);

  const [selectedJobId, setSelectedJobId] = useState("");
  const [notes, setNotes] = useState<JobNote[]>([]);
  const [noteBody, setNoteBody] = useState("");
  const [notesBusy, setNotesBusy] = useState(false);

  const [tasks, setTasks] = useState<JobTask[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [tasksBusy, setTasksBusy] = useState(false);

  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [interviewType, setInterviewType] = useState<InterviewType>("TECHNICAL");
  const [interviewAt, setInterviewAt] = useState("");
  const [interviewMode, setInterviewMode] = useState("");
  const [interviewNotes, setInterviewNotes] = useState("");
  const [interviewsBusy, setInterviewsBusy] = useState(false);
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>({
    timezone: "America/Chicago",
    digestHour: 8,
    emailReminders: true
  });
  const [reminderFeed, setReminderFeed] = useState<ReminderFeedItem[]>([]);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [remindersBusy, setRemindersBusy] = useState(false);

  const [agentInput, setAgentInput] = useState("");
  const [agentReply, setAgentReply] = useState("");
  const [agentBusy, setAgentBusy] = useState(false);

  const [tailorResume, setTailorResume] = useState("");
  const [tailorTargetRole, setTailorTargetRole] = useState("");
  const [tailorJobId, setTailorJobId] = useState("");
  const [tailorOutput, setTailorOutput] = useState("");
  const [tailorBusy, setTailorBusy] = useState(false);

  useEffect(() => {
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setLoadingData(false);
      return;
    }

    void bootstrapWithToken(token);
  }, []);

  useEffect(() => {
    if (!session) {
      setNotes([]);
      return;
    }

    if (!selectedJobId) {
      setNotes([]);
      return;
    }

    void loadNotes(session.token, selectedJobId);
  }, [session, selectedJobId]);

  const tierLabel = useMemo(() => {
    if (!entitlements) {
      return "FREE";
    }
    return entitlements.tier;
  }, [entitlements]);

  const selectedJob = useMemo(() => {
    return jobsResult.items.find((job) => job.id === selectedJobId) || null;
  }, [jobsResult.items, selectedJobId]);

  async function bootstrapWithToken(token: string) {
    try {
      const me = await apiFetch<SessionUser>("/auth/me", token);
      setSession({ token, user: me });
      await Promise.all([
        loadEntitlements(token),
        loadJobs(token),
        loadTailoringHistory(token),
        loadTasks(token),
        loadInterviews(token),
        loadReminderSettings(token),
        loadReminderFeed(token),
        loadOutbox(token)
      ]);
      setError(null);
    } catch {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      resetSessionState();
    } finally {
      setLoadingData(false);
    }
  }

  function resetSessionState() {
    setSession(null);
    setEntitlements(null);
    setJobsResult({ items: [], total: 0, page: 1, pageSize: 20 });
    setHistory({ items: [], total: 0, page: 1, pageSize: 5 });
    setSelectedJobId("");
    setNotes([]);
    setTasks([]);
    setInterviews([]);
    setReminderFeed([]);
    setOutbox([]);
  }

  async function loadEntitlements(token: string) {
    const data = await apiFetch<Entitlements>("/entitlements/me", token);
    setEntitlements(data);
  }

  async function loadJobs(token: string, page = 1) {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("pageSize", "20");
    if (searchQ.trim()) params.set("q", searchQ.trim());
    if (searchCompany.trim()) params.set("company", searchCompany.trim());
    if (searchLocation.trim()) params.set("location", searchLocation.trim());
    if (searchStage) params.set("stage", searchStage);

    const data = await apiFetch<JobListResult>(`/jobs?${params.toString()}`, token);
    setJobsResult(data);
    setSelectedJobId((prev) => prev || data.items[0]?.id || "");
  }

  async function loadTailoringHistory(token: string) {
    const data = await apiFetch<TailoringHistory>("/tailoring/history?page=1&pageSize=5", token);
    setHistory(data);
  }

  async function loadNotes(token: string, savedJobId: string) {
    const data = await apiFetch<JobNote[]>(`/applications/notes?savedJobId=${savedJobId}`, token);
    setNotes(data);
  }

  async function loadTasks(token: string) {
    const data = await apiFetch<JobTask[]>("/applications/tasks", token);
    setTasks(data);
  }

  async function loadInterviews(token: string) {
    const data = await apiFetch<InterviewItem[]>("/applications/interviews", token);
    setInterviews(data);
  }

  async function loadReminderSettings(token: string) {
    const data = await apiFetch<ReminderSettings>("/reminders/settings", token);
    setReminderSettings(data);
  }

  async function loadReminderFeed(token: string) {
    const data = await apiFetch<ReminderFeedItem[]>("/reminders/feed?limit=20", token);
    setReminderFeed(data);
  }

  async function loadOutbox(token: string) {
    const data = await apiFetch<OutboxItem[]>("/reminders/outbox?limit=20", token);
    setOutbox(data);
  }

  async function onAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setError(null);

    try {
      const path = authMode === "register" ? "/auth/register" : "/auth/login";
      const body = authMode === "register" ? { email, password, name: name.trim() || undefined } : { email, password };

      const result = await apiFetch<{ token: string; user: SessionUser }>(path, null, {
        method: "POST",
        body: JSON.stringify(body)
      });

      setSession({ token: result.token, user: result.user });
      window.localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
      await Promise.all([
        loadEntitlements(result.token),
        loadJobs(result.token),
        loadTailoringHistory(result.token),
        loadTasks(result.token),
        loadInterviews(result.token),
        loadReminderSettings(result.token),
        loadReminderFeed(result.token),
        loadOutbox(result.token)
      ]);
      setEmail("");
      setPassword("");
      setName("");
    } catch (err) {
      setError((err as Error).message || "Authentication failed");
    } finally {
      setAuthLoading(false);
      setLoadingData(false);
    }
  }

  async function onSaveJob(e: FormEvent) {
    e.preventDefault();
    if (!session) return;

    setJobSaving(true);
    setError(null);
    try {
      await apiFetch<{ ok: boolean }>("/ext/jobs", session.token, {
        method: "POST",
        body: JSON.stringify({
          title: jobTitle,
          company: jobCompany || undefined,
          location: jobLocation || undefined,
          url: jobUrl,
          description: jobDescription || undefined,
          source: "manual"
        })
      });

      setJobTitle("");
      setJobCompany("");
      setJobLocation("");
      setJobUrl("");
      setJobDescription("");
      await loadJobs(session.token, 1);
    } catch (err) {
      setError((err as Error).message || "Could not save job");
    } finally {
      setJobSaving(false);
    }
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSearching(true);
    setError(null);
    try {
      await loadJobs(session.token, 1);
    } catch (err) {
      setError((err as Error).message || "Search failed");
    } finally {
      setSearching(false);
    }
  }

  async function onSeedJobs() {
    if (!session) return;
    setSearching(true);
    setError(null);
    try {
      await apiFetch<{ seeded: number }>("/jobs/seed", session.token, {
        method: "POST",
        body: JSON.stringify({ roleHint: searchQ.trim() || "Software Engineer", count: 8 })
      });
      await loadJobs(session.token, 1);
    } catch (err) {
      setError((err as Error).message || "Seed failed");
    } finally {
      setSearching(false);
    }
  }

  async function onUpdateStage(jobId: string, stage: Stage) {
    if (!session) return;
    setBusyStageJobId(jobId);
    setError(null);
    try {
      await apiFetch<{ id: string; stage: Stage }>(`/jobs/${jobId}/stage`, session.token, {
        method: "PATCH",
        body: JSON.stringify({ stage })
      });
      await loadJobs(session.token, jobsResult.page);
    } catch (err) {
      setError((err as Error).message || "Stage update failed");
    } finally {
      setBusyStageJobId(null);
    }
  }

  async function onCreateNote(e: FormEvent) {
    e.preventDefault();
    if (!session || !selectedJobId || !noteBody.trim()) return;

    setNotesBusy(true);
    setError(null);
    try {
      await apiFetch<{ id: string }>("/applications/notes", session.token, {
        method: "POST",
        body: JSON.stringify({ savedJobId: selectedJobId, body: noteBody.trim() })
      });
      setNoteBody("");
      await loadNotes(session.token, selectedJobId);
    } catch (err) {
      setError((err as Error).message || "Could not create note");
    } finally {
      setNotesBusy(false);
    }
  }

  async function onCreateTask(e: FormEvent) {
    e.preventDefault();
    if (!session || !taskTitle.trim()) return;

    setTasksBusy(true);
    setError(null);
    try {
      await apiFetch<{ id: string }>("/applications/tasks", session.token, {
        method: "POST",
        body: JSON.stringify({
          title: taskTitle.trim(),
          savedJobId: selectedJobId || undefined,
          dueAt: taskDueAt ? new Date(taskDueAt).toISOString() : undefined
        })
      });
      setTaskTitle("");
      setTaskDueAt("");
      await loadTasks(session.token);
    } catch (err) {
      setError((err as Error).message || "Could not create task");
    } finally {
      setTasksBusy(false);
    }
  }

  async function onUpdateTaskStatus(taskId: string, status: TaskStatus) {
    if (!session) return;
    try {
      await apiFetch<{ id: string }>(`/applications/tasks/${taskId}`, session.token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await loadTasks(session.token);
    } catch (err) {
      setError((err as Error).message || "Task update failed");
    }
  }

  async function onCreateInterview(e: FormEvent) {
    e.preventDefault();
    if (!session || !selectedJobId || !interviewAt) return;

    setInterviewsBusy(true);
    setError(null);
    try {
      await apiFetch<{ id: string }>("/applications/interviews", session.token, {
        method: "POST",
        body: JSON.stringify({
          savedJobId: selectedJobId,
          interviewType,
          scheduledAt: new Date(interviewAt).toISOString(),
          mode: interviewMode || undefined,
          notes: interviewNotes || undefined
        })
      });
      setInterviewAt("");
      setInterviewMode("");
      setInterviewNotes("");
      await loadInterviews(session.token);
    } catch (err) {
      setError((err as Error).message || "Could not schedule interview");
    } finally {
      setInterviewsBusy(false);
    }
  }

  async function onUpdateReminderSettings(e: FormEvent) {
    e.preventDefault();
    if (!session) return;

    setRemindersBusy(true);
    setError(null);
    try {
      await apiFetch<ReminderSettings>("/reminders/settings", session.token, {
        method: "PATCH",
        body: JSON.stringify(reminderSettings)
      });
      await loadReminderSettings(session.token);
    } catch (err) {
      setError((err as Error).message || "Could not update reminder settings");
    } finally {
      setRemindersBusy(false);
    }
  }

  async function onRunReminderSweep() {
    if (!session) return;
    setRemindersBusy(true);
    setError(null);
    try {
      await apiFetch<{
        userId: string;
        taskRemindersCreated: number;
        interviewRemindersCreated: number;
        digestCreated: boolean;
      }>("/reminders/sweep/me", session.token, { method: "POST", body: JSON.stringify({}) });

      await Promise.all([loadReminderFeed(session.token), loadOutbox(session.token)]);
    } catch (err) {
      setError((err as Error).message || "Reminder sweep failed");
    } finally {
      setRemindersBusy(false);
    }
  }

  async function onStartTurbo() {
    if (!session) return;
    try {
      const checkout = await apiFetch<{ url?: string; mode: string }>("/billing/checkout", session.token, {
        method: "POST",
        body: JSON.stringify({})
      });
      if (checkout.url) {
        window.open(checkout.url, "_blank");
      }
    } catch (err) {
      setError((err as Error).message || "Unable to start checkout");
    }
  }

  async function onAskAgent(e: FormEvent) {
    e.preventDefault();
    if (!session || !agentInput.trim()) return;

    setAgentBusy(true);
    setError(null);
    try {
      const result = await apiFetch<AgentResponse>("/agent/chat", session.token, {
        method: "POST",
        body: JSON.stringify({
          message: agentInput.trim(),
          context: `Saved jobs: ${jobsResult.total}. Tasks: ${tasks.length}. Interviews: ${interviews.length}. Tier: ${tierLabel}.`
        })
      });
      setAgentReply(result.reply);
      setAgentInput("");
    } catch (err) {
      setError((err as Error).message || "Agent request failed");
    } finally {
      setAgentBusy(false);
    }
  }

  async function onRunTailoring(e: FormEvent) {
    e.preventDefault();
    if (!session) return;

    setTailorBusy(true);
    setError(null);
    try {
      const result = await apiFetch<{ outputText: string }>("/tailoring/run", session.token, {
        method: "POST",
        body: JSON.stringify({
          resumeText: tailorResume,
          targetRole: tailorTargetRole || undefined,
          savedJobId: tailorJobId || undefined
        })
      });

      setTailorOutput(result.outputText);
      await Promise.all([loadEntitlements(session.token), loadTailoringHistory(session.token)]);
    } catch (err) {
      setError((err as Error).message || "Tailoring failed");
    } finally {
      setTailorBusy(false);
    }
  }

  function logout() {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    resetSessionState();
    setLoadingData(false);
  }

  async function copyTokenForExtension() {
    if (!session) return;
    await navigator.clipboard.writeText(session.token);
    setTokenCopied(true);
    setTimeout(() => setTokenCopied(false), 1400);
  }

  if (loadingData) {
    return (
      <main className="shell">
        <section className="panel">
          <p className="eyebrow">Initializing workspace...</p>
          <h1>Preparing your job command center</h1>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="shell">
        <section className="auth-card">
          <p className="eyebrow">Jobright Turbo Clone</p>
          <h1>Land better roles with an AI-first stack</h1>
          <p className="lead">Create an account to unlock pipeline management, tracking, and extension sync.</p>

          <div className="auth-tabs">
            <button type="button" className={authMode === "register" ? "tab active" : "tab"} onClick={() => setAuthMode("register")}>
              Register
            </button>
            <button type="button" className={authMode === "login" ? "tab active" : "tab"} onClick={() => setAuthMode("login")}>
              Login
            </button>
          </div>

          <form className="auth-form" onSubmit={onAuthSubmit}>
            {authMode === "register" ? (
              <label>
                Name
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="A.J." />
              </label>
            ) : null}
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} placeholder="At least 8 characters" required />
            </label>
            <button type="submit" disabled={authLoading}>
              {authLoading ? "Working..." : authMode === "register" ? "Create account" : "Sign in"}
            </button>
          </form>

          {error ? <p className="error">{error}</p> : null}
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h1>{session.user.name || session.user.email}</h1>
          <p className="lead">Run the full applications board: search jobs, move stages, capture notes, schedule interviews.</p>
        </div>
        <div className="hero-actions">
          <span className="pill">Plan: {tierLabel}</span>
          <span className="pill">Credits: {entitlements?.credits ?? 0}</span>
          <span className="pill">Tailor left today: {entitlements?.usage.remainingTailorRuns ?? 0}</span>
          {tierLabel === "TURBO" ? (
            <button type="button" className="ghost" disabled>
              Turbo active
            </button>
          ) : (
            <button type="button" className="accent" onClick={onStartTurbo}>
              Upgrade to Turbo
            </button>
          )}
          <button type="button" className="ghost" onClick={copyTokenForExtension}>
            {tokenCopied ? "Token copied" : "Copy extension token"}
          </button>
          <button type="button" className="ghost" onClick={logout}>Logout</button>
        </div>
      </section>

      <section className="grid">
        <article className="panel">
          <h2>Quick Save Job</h2>
          <p className="muted">Add one role manually or use extension capture.</p>
          <form className="job-form" onSubmit={onSaveJob}>
            <label>Role title<input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} required /></label>
            <label>Company<input value={jobCompany} onChange={(e) => setJobCompany(e.target.value)} /></label>
            <label>Location<input value={jobLocation} onChange={(e) => setJobLocation(e.target.value)} /></label>
            <label>Source URL<input type="url" value={jobUrl} onChange={(e) => setJobUrl(e.target.value)} required /></label>
            <label>Description<textarea value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} rows={4} /></label>
            <button type="submit" disabled={jobSaving}>{jobSaving ? "Saving..." : "Save job"}</button>
          </form>
        </article>

        <article className="panel">
          <h2>Pipeline Search</h2>
          <p className="muted">{jobsResult.total} role(s) found. Move each role through its stage.</p>
          <form className="filters" onSubmit={onSearch}>
            <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search title or keywords" />
            <input value={searchCompany} onChange={(e) => setSearchCompany(e.target.value)} placeholder="Company" />
            <input value={searchLocation} onChange={(e) => setSearchLocation(e.target.value)} placeholder="Location" />
            <select value={searchStage} onChange={(e) => setSearchStage(e.target.value as "" | Stage)}>
              <option value="">All stages</option>
              {STAGE_OPTIONS.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
            </select>
            <div className="inline-actions">
              <button type="submit" disabled={searching}>{searching ? "Searching..." : "Search"}</button>
              <button type="button" className="ghost" onClick={onSeedJobs} disabled={searching}>Seed sample jobs</button>
            </div>
          </form>

          <div className="jobs-list">
            {jobsResult.items.length === 0 ? (
              <p className="muted">No jobs yet. Save one or seed sample data.</p>
            ) : jobsResult.items.map((job) => (
              <article key={job.id} className={selectedJobId === job.id ? "job-card selected" : "job-card"}>
                <a className="job-title" href={job.sourceUrl} target="_blank" rel="noreferrer">{job.title}</a>
                <p className="job-meta">{job.company || "Unknown company"} | {job.location || "No location"}</p>
                {job.description ? <p className="job-snippet">{job.description}</p> : null}
                <div className="inline-actions">
                  <select value={job.stage} onChange={(e) => onUpdateStage(job.id, e.target.value as Stage)} disabled={busyStageJobId === job.id}>
                    {STAGE_OPTIONS.map((stage) => <option key={stage} value={stage}>{stage}</option>)}
                  </select>
                  <button type="button" className="ghost" onClick={() => setSelectedJobId(job.id)}>Open board</button>
                  <span className="pill">{job.source || "manual"}</span>
                </div>
              </article>
            ))}
          </div>
        </article>

        <article className="panel">
          <h2>Applications Board</h2>
          <p className="muted">Selected role: {selectedJob ? `${selectedJob.title} (${selectedJob.company || "Unknown"})` : "None"}</p>
          {selectedJob ? (
            <div className="board-grid">
              <form className="job-form" onSubmit={onCreateNote}>
                <label>
                  Add note
                  <textarea value={noteBody} onChange={(e) => setNoteBody(e.target.value)} rows={4} placeholder="Capture recruiter feedback, prep notes, or blockers" required />
                </label>
                <button type="submit" disabled={notesBusy}>{notesBusy ? "Saving..." : "Save note"}</button>
              </form>
              <div className="history-list">
                {notes.length === 0 ? <p className="muted">No notes yet.</p> : notes.map((note) => (
                  <article key={note.id} className="history-card">
                    <p className="job-snippet">{note.body}</p>
                    <p className="job-meta">{new Date(note.createdAt).toLocaleString()}</p>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted">Select a saved job to manage notes and interviews.</p>
          )}
        </article>

        <article className="panel">
          <h2>Follow-up Tasks</h2>
          <form className="job-form" onSubmit={onCreateTask}>
            <label>Task title<input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required /></label>
            <label>Due at (optional)<input type="datetime-local" value={taskDueAt} onChange={(e) => setTaskDueAt(e.target.value)} /></label>
            <button type="submit" disabled={tasksBusy}>{tasksBusy ? "Saving..." : "Create task"}</button>
          </form>
          <div className="history-list">
            {tasks.length === 0 ? <p className="muted">No tasks yet.</p> : tasks.map((task) => (
              <article key={task.id} className="history-card">
                <p className="job-title">{task.title}</p>
                <p className="job-meta">{task.savedJob ? `${task.savedJob.title}` : "General task"}</p>
                <div className="inline-actions">
                  <select value={task.status} onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as TaskStatus)}>
                    {TASK_STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                  <span className="pill">{task.dueAt ? new Date(task.dueAt).toLocaleString() : "No due date"}</span>
                </div>
              </article>
            ))}
          </div>
        </article>

        <article className="panel">
          <h2>Interview Tracker</h2>
          <form className="job-form" onSubmit={onCreateInterview}>
            <label>
              Type
              <select value={interviewType} onChange={(e) => setInterviewType(e.target.value as InterviewType)}>
                {INTERVIEW_OPTIONS.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label>Scheduled at<input type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} required /></label>
            <label>Mode<input value={interviewMode} onChange={(e) => setInterviewMode(e.target.value)} placeholder="Zoom / onsite / phone" /></label>
            <label>Notes<textarea value={interviewNotes} onChange={(e) => setInterviewNotes(e.target.value)} rows={3} /></label>
            <button type="submit" disabled={interviewsBusy}>{interviewsBusy ? "Scheduling..." : "Schedule interview"}</button>
          </form>
          <div className="history-list">
            {interviews.length === 0 ? <p className="muted">No interviews scheduled.</p> : interviews.map((item) => (
              <article key={item.id} className="history-card">
                <p className="job-title">{item.interviewType} | {item.savedJob?.title || "Unknown role"}</p>
                <p className="job-meta">{new Date(item.scheduledAt).toLocaleString()} {item.mode ? `| ${item.mode}` : ""}</p>
                {item.notes ? <p className="job-snippet">{item.notes}</p> : null}
              </article>
            ))}
          </div>
        </article>

        <article className="panel">
          <h2>Reminders and Digest</h2>
          <p className="muted">Due-date nudges, interview alerts, and daily digest email settings.</p>
          <form className="job-form" onSubmit={onUpdateReminderSettings}>
            <label>
              Timezone
              <input
                value={reminderSettings.timezone}
                onChange={(e) =>
                  setReminderSettings((prev) => ({ ...prev, timezone: e.target.value }))
                }
                placeholder="America/Chicago"
              />
            </label>
            <label>
              Daily digest hour (0-23)
              <input
                type="number"
                min={0}
                max={23}
                value={reminderSettings.digestHour}
                onChange={(e) =>
                  setReminderSettings((prev) => ({
                    ...prev,
                    digestHour: Number(e.target.value)
                  }))
                }
              />
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={reminderSettings.emailReminders}
                onChange={(e) =>
                  setReminderSettings((prev) => ({
                    ...prev,
                    emailReminders: e.target.checked
                  }))
                }
              />
              Enable digest email queue
            </label>
            <div className="inline-actions">
              <button type="submit" disabled={remindersBusy}>
                {remindersBusy ? "Saving..." : "Save settings"}
              </button>
              <button
                type="button"
                className="ghost"
                onClick={onRunReminderSweep}
                disabled={remindersBusy}
              >
                {remindersBusy ? "Running..." : "Run reminder sweep"}
              </button>
            </div>
          </form>

          <h3 className="subhead">Reminder feed</h3>
          <div className="history-list">
            {reminderFeed.length === 0 ? (
              <p className="muted">No reminders yet.</p>
            ) : (
              reminderFeed.map((item) => (
                <article key={item.id} className="history-card">
                  <p className="job-title">{item.subject}</p>
                  <p className="job-meta">
                    {item.kind} | {new Date(item.scheduledFor).toLocaleString()}
                  </p>
                  <p className="job-snippet">{item.body}</p>
                </article>
              ))
            )}
          </div>

          <h3 className="subhead">Digest outbox</h3>
          <div className="history-list">
            {outbox.length === 0 ? (
              <p className="muted">No queued or sent digest emails yet.</p>
            ) : (
              outbox.map((item) => (
                <article key={item.id} className="history-card">
                  <p className="job-title">{item.subject}</p>
                  <p className="job-meta">
                    {item.toEmail} | {item.status}
                  </p>
                  <p className="job-meta">
                    {item.sentAt ? `Sent ${new Date(item.sentAt).toLocaleString()}` : "Pending send"}
                  </p>
                </article>
              ))
            )}
          </div>
        </article>

        <article className="panel">
          <h2>Tailoring Studio</h2>
          <p className="muted">Run resume tailoring with credit and daily-limit enforcement.</p>
          <form className="job-form" onSubmit={onRunTailoring}>
            <label>Target role<input value={tailorTargetRole} onChange={(e) => setTailorTargetRole(e.target.value)} placeholder="Senior Platform Engineer" /></label>
            <label>
              Reference saved job (optional)
              <select value={tailorJobId} onChange={(e) => setTailorJobId(e.target.value)}>
                <option value="">None</option>
                {jobsResult.items.map((job) => <option key={job.id} value={job.id}>{job.title}{job.company ? ` - ${job.company}` : ""}</option>)}
              </select>
            </label>
            <label>
              Resume text
              <textarea value={tailorResume} onChange={(e) => setTailorResume(e.target.value)} rows={7} required />
            </label>
            <button type="submit" disabled={tailorBusy}>{tailorBusy ? "Tailoring..." : "Run tailoring"}</button>
          </form>
          {tailorOutput ? <pre className="agent-reply">{tailorOutput}</pre> : null}

          <h3 className="subhead">Recent tailoring runs</h3>
          <div className="history-list">
            {history.items.length === 0 ? <p className="muted">No tailoring history yet.</p> : history.items.map((item) => (
              <article key={item.id} className="history-card">
                <p className="job-title">{item.targetRole || item.savedJob?.title || "Untitled run"}</p>
                <p className="job-meta">Credits used: {item.creditsUsed}</p>
                <p className="job-snippet">{item.outputText.slice(0, 170)}{item.outputText.length > 170 ? "..." : ""}</p>
              </article>
            ))}
          </div>
        </article>

        <article className="panel">
          <h2>Agent Copilot</h2>
          <p className="muted">Ask for strategy, outreach prompts, and prep plans.</p>
          <form className="job-form" onSubmit={onAskAgent}>
            <label>
              Ask your agent
              <input value={agentInput} onChange={(e) => setAgentInput(e.target.value)} placeholder="Give me a 7-day apply plan for my top 10 roles" required />
            </label>
            <button type="submit" disabled={agentBusy}>{agentBusy ? "Thinking..." : "Ask agent"}</button>
          </form>
          {agentReply ? <pre className="agent-reply">{agentReply}</pre> : null}
        </article>
      </section>

      {error ? <p className="error">{error}</p> : null}
    </main>
  );
}

async function apiFetch<T>(path: string, token?: string | null, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.message === "string" ? data.message : "Request failed";
    throw new Error(message);
  }

  return data as T;
}
