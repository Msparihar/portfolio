"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Eye,
  Activity,
  TrendingUp,
  RefreshCw,
  Globe,
  Monitor,
  Smartphone,
  Tablet,
  ExternalLink,
  LogOut,
  FileText,
  MousePointerClick,
  Link2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  MailCheck,
  MailWarning,
  AlertCircle,
  Clock,
  ArrowRight,
  Compass,
} from "lucide-react";

const SESSIONS_PAGE_SIZE = 15;
const PREVIEW_ACTION_COUNT = 4;

// Terminal-styled stat card
function StatCard({ icon: Icon, label, value, subtext, loading }) {
  return (
    <div className="border border-border/30 rounded-lg p-4 bg-background/50 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-md bg-green-500/10">
          <Icon className="w-5 h-5 text-green-500" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground font-mono truncate">{label}</p>
          {loading ? (
            <div className="h-6 w-16 bg-border/30 animate-pulse rounded mt-1" />
          ) : (
            <p className="text-xl font-bold font-mono text-foreground">{value}</p>
          )}
          {subtext && !loading && (
            <p className="text-[11px] text-muted-foreground font-mono truncate">
              {subtext}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// Terminal-styled table
function DataTable({ title, subtitle, headers, rows, loading }) {
  return (
    <div className="border border-border/30 rounded-lg overflow-hidden">
      <div className="px-4 py-3 bg-black/50 border-b border-border/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <span className="text-green-500 font-mono text-sm">$ {title}</span>
        {subtitle && (
          <span className="text-xs text-muted-foreground font-mono">
            {subtitle}
          </span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-background/50">
            <tr>
              {headers.map((h, i) => (
                <th
                  key={i}
                  className="px-4 py-2 text-left text-xs font-mono text-muted-foreground"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <tr key={i} className="border-t border-border/10">
                  {headers.map((_, j) => (
                    <td key={j} className="px-4 py-2">
                      <div className="h-4 w-20 bg-border/30 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr className="border-t border-border/10">
                <td
                  colSpan={headers.length}
                  className="px-4 py-8 text-center text-sm text-muted-foreground font-mono"
                >
                  No data available
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-t border-border/10 hover:bg-green-500/5"
                >
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className="px-4 py-2 text-sm font-mono text-foreground"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Simple bar chart
function BarChart({ data, loading }) {
  if (loading) {
    return <div className="h-48 bg-border/10 animate-pulse rounded" />;
  }

  if (!data || data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-muted-foreground font-mono text-sm">
        No data available
      </div>
    );
  }

  const maxValue = Math.max(...data.map((d) => d.views), 1);

  return (
    <div className="h-48 flex items-end gap-1 px-2">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <div
            className="w-full bg-green-500/60 rounded-t hover:bg-green-500/80 transition-colors min-h-[2px]"
            style={{
              height: `${(d.views / maxValue) * 100}%`,
              transition: `height 0.3s ease ${i * 0.05}s`,
            }}
            title={`${d.date}: ${d.views} views`}
          />
          <span className="text-[9px] text-muted-foreground font-mono truncate w-full text-center">
            {new Date(d.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
      ))}
    </div>
  );
}

// Device icon component
function DeviceIcon({ device, className = "w-4 h-4" }) {
  switch (device?.toLowerCase()) {
    case "mobile":
      return <Smartphone className={className} />;
    case "tablet":
      return <Tablet className={className} />;
    default:
      return <Monitor className={className} />;
  }
}

// Formatting helpers for non-technical readability
function formatRelativeTime(isoString) {
  if (!isoString) return "Unknown time";
  const date = new Date(isoString);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (!Number.isFinite(diffSec)) return "Unknown time";
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatLocalTimestamp(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDuration(seconds) {
  if (!seconds || seconds < 1) return "<1s";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const remSec = seconds % 60;
  return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
}

function formatOffset(offsetSec) {
  if (!offsetSec || offsetSec <= 0) return "+0s";
  if (offsetSec < 60) return `+${offsetSec}s`;
  const mins = Math.floor(offsetSec / 60);
  const remSec = offsetSec % 60;
  return remSec > 0 ? `+${mins}m ${remSec}s` : `+${mins}m`;
}

function getSourceBadgeClass(sourceKey) {
  switch (sourceKey) {
    case "linkedin":
      return "bg-blue-500/15 text-blue-400 border-blue-500/30";
    case "github":
      return "bg-purple-500/15 text-purple-300 border-purple-500/30";
    case "twitter":
      return "bg-sky-500/15 text-sky-400 border-sky-500/30";
    case "resume":
      return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
    case "email":
      return "bg-amber-500/15 text-amber-400 border-amber-500/30";
    case "blog":
      return "bg-pink-500/15 text-pink-400 border-pink-500/30";
    case "direct":
      return "bg-white/5 text-muted-foreground border-border/40";
    default:
      return "bg-green-500/10 text-green-400 border-green-500/30";
  }
}

function getActionChipClass(type) {
  switch (type) {
    case "resume_request":
    case "contact_click":
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    case "project_open":
    case "external_click":
    case "ghibli_open":
      return "bg-green-500/10 text-green-400 border-green-500/25";
    default:
      return "bg-black/30 text-foreground/80 border-border/30";
  }
}

function EmailAlertBadge({ emailAlert, engaged }) {
  const status = emailAlert?.status || "none";
  const label = emailAlert?.label || "No alert";

  switch (status) {
    case "sent":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-green-500/15 text-green-400 border-green-500/30">
          <MailCheck className="w-3 h-3" />
          {label}
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-red-500/15 text-red-400 border-red-500/30">
          <AlertCircle className="w-3 h-3" />
          {label}
        </span>
      );
    case "unconfigured":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-amber-500/15 text-amber-400 border-amber-500/30">
          <MailWarning className="w-3 h-3" />
          {label}
        </span>
      );
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-sky-500/15 text-sky-400 border-sky-500/30">
          <Clock className="w-3 h-3" />
          {label}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-white/5 text-muted-foreground border-border/30">
          {engaged ? "No email status" : "No alert"}
        </span>
      );
  }
}

function EngagementBadge({ engagement }) {
  if (engagement?.engaged) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-green-500/15 text-green-400 border-green-500/30">
        <Sparkles className="w-3 h-3" />
        Engaged
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono border bg-white/5 text-muted-foreground border-border/30">
      Brief visit
    </span>
  );
}

function formatDeviceSummary(device) {
  if (!device) return "Unknown device";
  const parts = [device.label || "Unknown"];
  if (device.os) parts.push(device.os);
  if (device.browser) parts.push(device.browser);
  return parts.join(" · ");
}

function RecentSessionsPanel({
  sessionsData,
  loading,
  error,
  engagedOnly,
  onToggleEngagedOnly,
}) {
  const [expandedKey, setExpandedKey] = useState(null);
  const sessions = sessionsData?.sessions || [];
  const summary = sessionsData?.summary;

  const toggleRow = (key) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  return (
    <div className="border border-border/30 rounded-lg overflow-hidden bg-background/50">
      {/* Header */}
      <div className="px-4 py-3 bg-black/50 border-b border-border/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-green-500" />
            <span className="text-green-500 font-mono text-sm">
              $ tail -n {SESSIONS_PAGE_SIZE} sessions.log
            </span>
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Recent anonymous visits — source, actions, engagement, and email alert status
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {summary && !loading && (
            <span className="text-xs text-muted-foreground font-mono mr-1">
              {engagedOnly
                ? `${summary.shown} of ${summary.engagedSessions} engaged`
                : `${summary.shown} of ${summary.totalSessions} visits`}
            </span>
          )}

          <div className="inline-flex rounded-md border border-border/30 bg-black/30 p-0.5">
            <button
              type="button"
              onClick={() => onToggleEngagedOnly(false)}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                !engagedOnly
                  ? "bg-green-500/20 text-green-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => onToggleEngagedOnly(true)}
              className={`px-2.5 py-1 rounded text-xs font-mono transition-colors ${
                engagedOnly
                  ? "bg-green-500/20 text-green-400"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Engaged only
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {error ? (
        <div className="p-4 text-sm font-mono text-red-400">
          Could not load recent sessions: {error}
        </div>
      ) : loading ? (
        <div className="divide-y divide-border/10">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-20 bg-border/30 animate-pulse rounded-full" />
                  <div className="h-4 w-28 bg-border/30 animate-pulse rounded" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-5 w-16 bg-border/30 animate-pulse rounded-full" />
                  <div className="h-5 w-20 bg-border/30 animate-pulse rounded-full" />
                </div>
              </div>
              <div className="h-5 w-2/3 bg-border/20 animate-pulse rounded" />
            </div>
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-muted-foreground font-mono">
          {engagedOnly
            ? "No engaged sessions recorded in this time range."
            : "No sessions recorded in this time range."}
        </div>
      ) : (
        <div className="divide-y divide-border/15">
          {sessions.map((session) => {
            const isExpanded = expandedKey === session.key;
            const actions = session.actions || [];
            const previewActions = actions.slice(0, PREVIEW_ACTION_COUNT);
            const extraCount = Math.max(
              0,
              (session.actionCount || actions.length) - previewActions.length
            );

            return (
              <div key={session.key} className="transition-colors hover:bg-green-500/[0.03]">
                <button
                  type="button"
                  onClick={() => toggleRow(session.key)}
                  aria-expanded={isExpanded}
                  className="w-full text-left px-4 py-3.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-green-500/50"
                >
                  {/* Top row: source, time, device on left; engagement + email status + chevron on right */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-mono">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-medium ${getSourceBadgeClass(
                          session.source?.key
                        )}`}
                      >
                        {session.source?.label || "Direct"}
                        {session.source?.via === "tag" && (
                          <span className="opacity-65 text-[10px]">link</span>
                        )}
                      </span>

                      <span
                        className="text-foreground/90"
                        title={formatLocalTimestamp(session.startedAt)}
                      >
                        {formatRelativeTime(session.startedAt)}
                      </span>

                      {session.durationSec > 0 && (
                        <span className="text-muted-foreground">
                          · {formatDuration(session.durationSec)}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <DeviceIcon
                          device={session.device?.type}
                          className="w-3.5 h-3.5"
                        />
                        {formatDeviceSummary(session.device)}
                      </span>

                      {session.device?.country && (
                        <span className="px-1.5 py-0.5 rounded bg-black/30 border border-border/20 text-[11px] text-muted-foreground">
                          {session.device.country}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <EngagementBadge engagement={session.engagement} />
                      <EmailAlertBadge
                        emailAlert={session.emailAlert}
                        engaged={session.engagement?.engaged}
                      />
                      <span className="text-muted-foreground ml-0.5">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Second row: compact action sequence */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-mono">
                    {previewActions.length === 0 ? (
                      <span className="text-muted-foreground">
                        Visited {session.entryPage || "/"} (no clicks recorded)
                      </span>
                    ) : (
                      <>
                        {previewActions.map((step, idx) => (
                          <span
                            key={`${session.key}-preview-${idx}`}
                            className="inline-flex items-center gap-1.5"
                          >
                            {idx > 0 && (
                              <ArrowRight className="w-3 h-3 text-muted-foreground/60 shrink-0" />
                            )}
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] ${getActionChipClass(
                                step.type
                              )}`}
                            >
                              {step.label}
                            </span>
                          </span>
                        ))}
                        {extraCount > 0 && (
                          <span className="text-[11px] text-muted-foreground pl-1">
                            +{extraCount} more
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </button>

                {/* Expanded chronological timeline */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-border/15 bg-black/25">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-muted-foreground mb-3 pt-2">
                      <span>Started: {formatLocalTimestamp(session.startedAt)}</span>
                      <span>Duration: {formatDuration(session.durationSec)}</span>
                      <span>Entry: {session.entryPage || "/"}</span>
                      <span>
                        Pages: {session.pageCount || 0} · Steps: {session.actionCount || 0}
                      </span>
                    </div>

                    {actions.length > 0 ? (
                      <ol className="space-y-1.5 border-l border-border/30 ml-1.5 pl-3">
                        {actions.map((step, idx) => (
                          <li
                            key={`${session.key}-step-${idx}`}
                            className="flex flex-wrap items-center gap-2 text-xs font-mono"
                          >
                            <span className="text-[11px] text-muted-foreground w-14 shrink-0">
                              {formatOffset(step.offsetSec)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] ${getActionChipClass(
                                step.type
                              )}`}
                            >
                              {step.label}
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-xs font-mono text-muted-foreground">
                        No detailed actions recorded for this visit.
                      </p>
                    )}

                    {session.hasMoreActions && (
                      <p className="text-[11px] font-mono text-muted-foreground mt-2">
                        Showing first {actions.length} of {session.actionCount} steps in this visit.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Ref link presets - short codes (keep ?ref=ln, tw, gh, cv, em, bl intact)
const REF_PRESETS = [
  { name: "LinkedIn", ref: "ln" },
  { name: "GitHub", ref: "gh" },
  { name: "Twitter", ref: "tw" },
  { name: "Resume", ref: "cv" },
  { name: "Email", ref: "em" },
  { name: "Blog", ref: "bl" },
];

// Link Generator component
function LinkGenerator({ baseUrl = "https://manishsingh.tech" }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(null);
  const [customRef, setCustomRef] = useState("");
  const [copied, setCopied] = useState(false);

  const getGeneratedUrl = () => {
    const ref = selectedPreset?.ref || customRef.trim();
    if (!ref) return null;
    return `${baseUrl}/?ref=${ref}`;
  };

  const handleCopy = async () => {
    const url = getGeneratedUrl();
    if (url) {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePresetClick = (preset) => {
    setSelectedPreset(preset);
    setCustomRef("");
  };

  const handleCustomRefChange = (e) => {
    setCustomRef(e.target.value);
    setSelectedPreset(null);
  };

  const generatedUrl = getGeneratedUrl();

  return (
    <div className="border border-border/30 rounded-lg overflow-hidden bg-background/50">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 bg-black/50 border-b border-border/20 flex items-center justify-between hover:bg-black/60 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-green-500" />
          <span className="text-green-500 font-mono text-sm">$ generate-link</span>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Preset buttons */}
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-2">Quick presets:</p>
            <div className="flex flex-wrap gap-2">
              {REF_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.ref}
                  onClick={() => handlePresetClick(preset)}
                  className={`px-3 py-1.5 rounded-md text-sm font-mono transition-colors ${
                    selectedPreset?.ref === preset.ref
                      ? "bg-green-500/20 text-green-500 border border-green-500/50"
                      : "bg-black/30 text-muted-foreground border border-border/30 hover:border-green-500/30 hover:text-green-500"
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* Custom ref input */}
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-2">Or custom ref:</p>
            <input
              type="text"
              value={customRef}
              onChange={handleCustomRefChange}
              placeholder="xx"
              className="w-24 px-3 py-2 bg-black/30 border border-border/30 rounded-md text-sm font-mono text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-green-500/50"
            />
          </div>

          {/* Generated URL */}
          {generatedUrl && (
            <div>
              <p className="text-xs text-muted-foreground font-mono mb-2">Generated URL:</p>
              <div className="flex gap-2">
                <div className="flex-1 px-3 py-2 bg-black/50 border border-border/30 rounded-md text-sm font-mono text-green-500 overflow-x-auto whitespace-nowrap">
                  {generatedUrl}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-2 bg-green-500/10 border border-green-500/30 rounded-md hover:bg-green-500/20 transition-colors"
                  title="Copy to clipboard"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4 text-green-500" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AnalyticsDashboardInteractive() {
  const [range, setRange] = useState("7d");
  const [engagedOnly, setEngagedOnly] = useState(false);
  const [data, setData] = useState(null);
  const [deviceData, setDeviceData] = useState(null);
  const [referrerData, setReferrerData] = useState(null);
  const [geoData, setGeoData] = useState(null);
  const [utmData, setUtmData] = useState(null);
  const [sessionsData, setSessionsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sessionsError, setSessionsError] = useState(null);
  const router = useRouter();
  const dashboardReqId = useRef(0);
  const sessionsReqId = useRef(0);

  const fetchSessions = useCallback(
    async (targetRange, onlyEngaged) => {
      const reqId = ++sessionsReqId.current;
      setSessionsLoading(true);
      setSessionsError(null);

      try {
        const engagedParam = onlyEngaged ? "&engaged=true" : "";
        const res = await fetch(
          `/api/analytics/data?range=${targetRange}&metric=sessions&limit=${SESSIONS_PAGE_SIZE}${engagedParam}`
        );

        if (res.status === 401) {
          router.push("/admin/analytics/login");
          return;
        }
        if (!res.ok) {
          throw new Error("Failed to fetch recent sessions");
        }

        const json = await res.json();
        if (reqId === sessionsReqId.current) {
          setSessionsData(json);
        }
      } catch (err) {
        if (reqId === sessionsReqId.current) {
          setSessionsError(err.message);
        }
      } finally {
        if (reqId === sessionsReqId.current) {
          setSessionsLoading(false);
        }
      }
    },
    [router]
  );

  const fetchDashboard = useCallback(
    async (targetRange) => {
      const reqId = ++dashboardReqId.current;
      setLoading(true);
      setError(null);

      try {
        const [overviewRes, devicesRes, referrersRes, geoRes, utmRes] =
          await Promise.all([
            fetch(`/api/analytics/data?range=${targetRange}&metric=overview`),
            fetch(`/api/analytics/data?range=${targetRange}&metric=devices`),
            fetch(`/api/analytics/data?range=${targetRange}&metric=referrers`),
            fetch(`/api/analytics/data?range=${targetRange}&metric=geography`),
            fetch(`/api/analytics/data?range=${targetRange}&metric=utm`),
          ]);

        if (
          [overviewRes, devicesRes, referrersRes, geoRes, utmRes].some(
            (r) => r.status === 401
          )
        ) {
          router.push("/admin/analytics/login");
          return;
        }

        if (!overviewRes.ok) {
          throw new Error("Failed to fetch data");
        }

        const [overview, devices, referrers, geo, utm] = await Promise.all([
          overviewRes.json(),
          devicesRes.ok ? devicesRes.json() : null,
          referrersRes.ok ? referrersRes.json() : null,
          geoRes.ok ? geoRes.json() : null,
          utmRes.ok ? utmRes.json() : null,
        ]);

        if (reqId === dashboardReqId.current) {
          setData(overview);
          setDeviceData(devices);
          setReferrerData(referrers);
          setGeoData(geo);
          setUtmData(utm);
        }
      } catch (err) {
        if (reqId === dashboardReqId.current) {
          setError(err.message);
        }
      } finally {
        if (reqId === dashboardReqId.current) {
          setLoading(false);
        }
      }
    },
    [router]
  );

  const handleRefreshAll = () => {
    fetchDashboard(range);
    fetchSessions(range, engagedOnly);
  };

  useEffect(() => {
    fetchDashboard(range);
  }, [range, fetchDashboard]);

  useEffect(() => {
    fetchSessions(range, engagedOnly);
  }, [range, engagedOnly, fetchSessions]);

  const handleLogout = async () => {
    await fetch("/api/analytics/auth", { method: "DELETE" });
    router.push("/admin/analytics/login");
  };

  const engagedRate =
    data?.summary?.sessions > 0
      ? `${Math.round(
          ((data?.summary?.engagedSessions || 0) / data.summary.sessions) * 100
        )}% of visits`
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono text-foreground">
            <span className="text-green-500">$</span> analytics --dashboard
          </h1>
          <p className="text-sm text-muted-foreground font-mono mt-1">
            Server-side analytics • Ad-blocker proof
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Date range selector */}
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="px-3 py-2 bg-background/50 border border-border/30 rounded-md text-sm font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-green-500/50"
          >
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
          </select>

          {/* Refresh button */}
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={loading || sessionsLoading}
            className="p-2 border border-border/30 rounded-md hover:bg-green-500/10 transition-colors disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw
              className={`w-4 h-4 text-green-500 ${
                loading || sessionsLoading ? "animate-spin" : ""
              }`}
            />
          </button>

          {/* Logout button */}
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 border border-border/30 rounded-md hover:bg-red-500/10 transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4 text-muted-foreground hover:text-red-500" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 border border-red-500/30 rounded-lg bg-red-500/10 text-red-500 font-mono text-sm">
          Error: {error}
        </div>
      )}

      {/* Overview stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard
          icon={Eye}
          label="Page Views"
          value={data?.summary?.pageViews?.toLocaleString() || "0"}
          loading={loading}
        />
        <StatCard
          icon={Users}
          label="Unique Visitors"
          value={data?.summary?.uniqueVisitors?.toLocaleString() || "0"}
          loading={loading}
        />
        <StatCard
          icon={Activity}
          label="Sessions"
          value={data?.summary?.sessions?.toLocaleString() || "0"}
          loading={loading}
        />
        <StatCard
          icon={Sparkles}
          label="Engaged Visits"
          value={data?.summary?.engagedSessions?.toLocaleString() || "0"}
          subtext={engagedRate}
          loading={loading}
        />
        <StatCard
          icon={TrendingUp}
          label="Pages/Session"
          value={data?.summary?.avgPagesPerSession || "0"}
          loading={loading}
        />
      </div>

      {/* Link Generator */}
      <LinkGenerator />

      {/* Traffic Sources */}
      <DataTable
        title="cat sources.log"
        subtitle="Tagged links + referring sites (deduplicated)"
        headers={["Source", "Sessions", "% of Total"]}
        rows={
          utmData?.sources?.map((s) => {
            const pct =
              utmData.totalSessions > 0
                ? Math.round((s.sessions / utmData.totalSessions) * 100)
                : 0;
            return [
              <span
                key={s.key || s.source}
                className="inline-flex items-center gap-2"
              >
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-xs border ${getSourceBadgeClass(
                    s.key
                  )}`}
                >
                  {s.label || s.source}
                </span>
              </span>,
              s.sessions.toLocaleString(),
              <div key={`${s.key || s.source}-pct`} className="flex items-center gap-2">
                <div className="w-16 h-1.5 rounded-full bg-border/30 overflow-hidden hidden sm:block">
                  <div
                    className="h-full bg-green-500/70 rounded-full"
                    style={{ width: `${Math.min(100, pct)}%` }}
                  />
                </div>
                <span>{pct}%</span>
              </div>,
            ];
          }) || []
        }
        loading={loading}
      />

      {/* Recent Anonymous Session Journeys */}
      <RecentSessionsPanel
        sessionsData={sessionsData}
        loading={sessionsLoading}
        error={sessionsError}
        engagedOnly={engagedOnly}
        onToggleEngagedOnly={setEngagedOnly}
      />

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily views chart */}
        <div className="border border-border/30 rounded-lg p-4 bg-background/50">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-green-500" />
            <span className="text-sm font-mono text-muted-foreground">
              Daily Page Views
            </span>
          </div>
          <BarChart data={data?.dailyStats || []} loading={loading} />
        </div>

        {/* Top pages */}
        <DataTable
          title="cat top-pages.log"
          headers={["Page", "Views"]}
          rows={
            data?.topPages?.map((p) => [p.path, p.views.toLocaleString()]) || []
          }
          loading={loading}
        />
      </div>

      {/* Second row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Referring sites */}
        <DataTable
          title="cat referrers.log"
          subtitle="Normalized referring sites"
          headers={["Site", "Sessions"]}
          rows={
            referrerData?.referrers?.map((r) => [
              r.referrer,
              r.sessions.toLocaleString(),
            ]) || []
          }
          loading={loading}
        />

        {/* Geography */}
        <DataTable
          title="cat geography.log"
          headers={["Country", "Visitors"]}
          rows={
            geoData?.countries?.map((c) => [
              c.country,
              c.visitors.toLocaleString(),
            ]) || []
          }
          loading={loading}
        />
      </div>

      {/* Device stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Devices */}
        <div className="border border-border/30 rounded-lg p-4 bg-background/50">
          <div className="flex items-center gap-2 mb-4">
            <Monitor className="w-4 h-4 text-green-500" />
            <span className="text-sm font-mono text-muted-foreground">
              Devices
            </span>
          </div>
          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-border/30 animate-pulse rounded" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {deviceData?.devices?.map((d, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 bg-black/20 rounded"
                >
                  <div className="flex items-center gap-2 text-sm font-mono">
                    <DeviceIcon device={d.device} />
                    <span className="capitalize">{d.device}</span>
                  </div>
                  <span className="text-sm font-mono text-green-500">
                    {d.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Browsers */}
        <div className="border border-border/30 rounded-lg p-4 bg-background/50">
          <div className="flex items-center gap-2 mb-4">
            <Globe className="w-4 h-4 text-green-500" />
            <span className="text-sm font-mono text-muted-foreground">
              Browsers
            </span>
          </div>
          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-border/30 animate-pulse rounded" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {deviceData?.browsers?.slice(0, 5).map((b, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 bg-black/20 rounded"
                >
                  <span className="text-sm font-mono">{b.browser}</span>
                  <span className="text-sm font-mono text-green-500">
                    {b.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Operating Systems */}
        <div className="border border-border/30 rounded-lg p-4 bg-background/50">
          <div className="flex items-center gap-2 mb-4">
            <MousePointerClick className="w-4 h-4 text-green-500" />
            <span className="text-sm font-mono text-muted-foreground">
              Operating Systems
            </span>
          </div>
          {loading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-8 bg-border/30 animate-pulse rounded" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {deviceData?.operatingSystems?.slice(0, 5).map((o, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-2 bg-black/20 rounded"
                >
                  <span className="text-sm font-mono">{o.os}</span>
                  <span className="text-sm font-mono text-green-500">
                    {o.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center text-xs text-muted-foreground font-mono pt-4 border-t border-border/20">
        <span className="text-green-500">●</span> Analytics running •{" "}
        <a
          href="/"
          className="hover:text-green-500 transition-colors inline-flex items-center gap-1"
        >
          Back to site <ExternalLink className="w-3 h-3" />
        </a>
      </div>
    </div>
  );
}
