import { describe, expect, test } from "bun:test";
import {
  formatJourneyAction,
  formatPageLabel,
  sanitizePath,
  serializeSessionJourney,
} from "../adminAnalytics.js";

describe("adminAnalytics sanitizePath", () => {
  test("maps known Blue Horizon sections, project slugs, and OS worlds to normalized paths", () => {
    expect(sanitizePath("/")).toBe("/");
    expect(sanitizePath("/#home")).toBe("/");
    expect(sanitizePath("/#work")).toBe("/work");
    expect(sanitizePath("/#writing")).toBe("/writing");
    expect(sanitizePath("/#about")).toBe("/about");
    expect(sanitizePath("/#me")).toBe("/about");
    expect(sanitizePath("/#experience")).toBe("/experience");
    expect(sanitizePath("/#contact")).toBe("/contact");
    expect(sanitizePath("/#resume")).toBe("/resume");
    expect(sanitizePath("/#menu")).toBe("/menu");

    expect(sanitizePath("/#project/stt-go")).toBe("/project/stt-go");
    expect(sanitizePath("/#project/STT-Go/")).toBe("/project/stt-go");
    expect(sanitizePath("/#project/novel-reader")).toBe("/project/novel-reader");
    expect(sanitizePath("/#project/novelraven")).toBe("/project/novelraven");
    expect(sanitizePath("/#project/novel-writing-ai-with-llama-3-1")).toBe(
      "/project/novel-writing-ai-with-llama-3-1"
    );

    expect(sanitizePath("/?os=ghibli")).toBe("/os/ghibli");
    expect(sanitizePath("/?os=elden-ring")).toBe("/os/elden-ring");
    expect(sanitizePath("/?os=got")).toBe("/os/got");
    expect(sanitizePath("/?os=ghibli&app=terminal")).toBe("/os/ghibli");

    // Full URLs and already-normalized paths remain idempotent
    expect(sanitizePath("https://manishsingh.tech/#work")).toBe("/work");
    expect(sanitizePath("https://manishsingh.tech/#project/stt-go")).toBe("/project/stt-go");
    expect(sanitizePath("https://manishsingh.tech/?os=ghibli")).toBe("/os/ghibli");
    expect(sanitizePath("/work")).toBe("/work");
    expect(sanitizePath("/project/stt-go")).toBe("/project/stt-go");
    expect(sanitizePath("/os/ghibli")).toBe("/os/ghibli");
    expect(sanitizePath("/projects")).toBe("/projects");
    expect(sanitizePath("/blog")).toBe("/blog");
    expect(sanitizePath("/contact")).toBe("/contact");
  });

  test("strips arbitrary query params, private text, unknown fragments, and unsafe inputs", () => {
    expect(
      sanitizePath("/?os=ghibli&token=secret123&email=user@example.com&name=Alice")
    ).toBe("/os/ghibli");
    expect(
      sanitizePath("/?token=secret123&email=user@example.com#work")
    ).toBe("/work");
    expect(
      sanitizePath("/?ref=ln&secret=private_note#project/stt-go")
    ).toBe("/project/stt-go");
    expect(
      sanitizePath("https://manishsingh.tech/?os=elden-ring&secret=hide#private-fragment")
    ).toBe("/os/elden-ring");

    // Unknown worlds, unknown project slugs, unknown fragments, and arbitrary queries collapse to "/"
    expect(sanitizePath("/?os=secret-world&token=123")).toBe("/");
    expect(sanitizePath("/?os=false&token=123")).toBe("/");
    expect(sanitizePath("/?email=alice@example.com&note=private")).toBe("/");
    expect(sanitizePath("/#private-secret-note")).toBe("/");
    expect(sanitizePath("/#email=alice@example.com")).toBe("/");
    expect(sanitizePath("/#project/unknown-client-project")).toBe("/");
    expect(sanitizePath("/#project/stt-go?token=secret")).toBe("/");
    expect(sanitizePath("/project/unknown-client-project")).toBe("/");
    expect(sanitizePath("/os/unknown-world")).toBe("/");
    expect(sanitizePath("/projects?token=secret&email=a@b.com#private")).toBe("/projects");

    // Malformed and malicious inputs fall back safely to "/"
    expect(sanitizePath("//evil.com/phish")).toBe("/");
    expect(sanitizePath("javascript:alert(1)")).toBe("/");
    expect(sanitizePath("/../etc/passwd")).toBe("/");
    expect(sanitizePath("/#work\r\nBcc:evil@x.com")).toBe("/");
    expect(sanitizePath("/<script>alert(1)</script>")).toBe("/");
    expect(sanitizePath("")).toBe("/");
    expect(sanitizePath(null)).toBe("/");
  });

  test("formats labels clearly for normalized sections, projects, and OS worlds", () => {
    expect(formatPageLabel("/#work")).toBe("Work");
    expect(formatPageLabel("/#project/stt-go")).toBe("Project: STT-Go");
    expect(formatPageLabel("/#project/novelraven")).toBe("Project: NovelRaven");
    expect(formatPageLabel("/?os=ghibli")).toBe("Ghibli OS");
    expect(formatPageLabel("/?os=elden-ring")).toBe("Elden Ring OS");
    expect(formatPageLabel("/?os=got")).toBe("Game of Thrones OS");
    expect(formatPageLabel("/?secret=1#unknown")).toBe("Home");

    expect(formatJourneyAction("project_open", "stt-go", false)).toBe(
      "Opened project: STT-Go"
    );
    expect(formatJourneyAction("ghibli_open", "ghibli", false)).toBe(
      "Entered Ghibli mode"
    );
    expect(formatJourneyAction("ghibli_open", "elden-ring", false)).toBe(
      "Entered Elden Ring mode"
    );
  });
});

describe("adminAnalytics serializeSessionJourney timeline deduplication", () => {
  test("suppresses duplicate same-destination pageview + action pairs on Home -> Work -> Project -> Link -> OS -> Back", () => {
    const t0 = Date.parse("2026-12-15T10:00:00.000Z");
    const at = (ms) => new Date(t0 + ms).toISOString();

    const journey = serializeSessionJourney({
      startedAt: at(0),
      endedAt: at(45_000),
      entryPage: "/?token=secret123",
      utmSource: "ln",
      visitor: { device: "desktop", browser: "Chrome", os: "macOS", country: "US" },
      pageViews: [
        { path: "/?token=secret123", viewedAt: at(0), duration: 5 },
        { path: "/#work", viewedAt: at(5_000), duration: 7 },
        { path: "/#project/stt-go", viewedAt: at(12_000), duration: 10 },
        { path: "/?os=ghibli&app=terminal&secret=drop", viewedAt: at(25_000), duration: 15 },
        { path: "/#work", viewedAt: at(40_000), duration: 5 },
      ],
      events: [
        { name: "engaged", properties: { target: "pointerdown", alertStatus: "sent" }, createdAt: at(2_000) },
        { name: "section_view", properties: { target: "work" }, createdAt: at(5_150) },
        { name: "project_open", properties: { target: "stt-go" }, createdAt: at(12_150) },
        { name: "external_click", properties: { target: "github" }, createdAt: at(18_000) },
        { name: "ghibli_open", properties: { target: "ghibli" }, createdAt: at(25_150) },
        { name: "ghibli_exit", properties: { target: "ghibli" }, createdAt: at(40_100) },
        { name: "section_view", properties: { target: "work" }, createdAt: at(40_200) },
      ],
    });

    expect(journey.entryPage).toBe("/");
    expect(journey.actions.map((a) => ({ type: a.type, label: a.label }))).toEqual([
      { type: "pageview", label: "Landed on Home" },
      { type: "section_view", label: "Viewed Work" },
      { type: "project_open", label: "Opened project: STT-Go" },
      { type: "external_click", label: "Clicked link: GitHub" },
      { type: "ghibli_open", label: "Entered Ghibli mode" },
      { type: "ghibli_exit", label: "Exited Ghibli mode" },
      { type: "section_view", label: "Viewed Work" },
    ]);
    expect(journey.actionCount).toBe(7);
  });

  test("preserves accurate first landing on deep links without duplicating the paired initial route event", () => {
    const t0 = Date.parse("2026-12-15T11:00:00.000Z");
    const at = (ms) => new Date(t0 + ms).toISOString();

    const projectLanding = serializeSessionJourney({
      startedAt: at(0),
      entryPage: "/#project/stt-go",
      pageViews: [
        { path: "/#project/stt-go", viewedAt: at(0) },
        { path: "/#contact", viewedAt: at(10_000) },
      ],
      events: [
        { name: "project_open", properties: { target: "stt-go" }, createdAt: at(120) },
        { name: "external_click", properties: { target: "github" }, createdAt: at(4_000) },
        { name: "section_view", properties: { target: "contact" }, createdAt: at(10_120) },
        { name: "contact_click", properties: { target: "email" }, createdAt: at(14_000) },
      ],
    });

    expect(projectLanding.entryPage).toBe("/project/stt-go");
    expect(projectLanding.actions.map((a) => ({ type: a.type, label: a.label }))).toEqual([
      { type: "pageview", label: "Landed on Project: STT-Go" },
      { type: "external_click", label: "Clicked link: GitHub" },
      { type: "section_view", label: "Viewed Contact" },
      { type: "contact_click", label: "Clicked contact: Email" },
    ]);

    const osLanding = serializeSessionJourney({
      startedAt: at(0),
      entryPage: "/?os=ghibli&token=private_token",
      pageViews: [
        { path: "/?os=ghibli&token=private_token", viewedAt: at(0) },
        { path: "/", viewedAt: at(15_000) },
      ],
      events: [
        { name: "ghibli_open", properties: { target: "ghibli" }, createdAt: at(100) },
        { name: "ghibli_exit", properties: { target: "ghibli" }, createdAt: at(15_100) },
      ],
    });

    expect(osLanding.entryPage).toBe("/os/ghibli");
    expect(osLanding.actions.map((a) => ({ type: a.type, label: a.label }))).toEqual([
      { type: "pageview", label: "Landed on Ghibli OS" },
      { type: "pageview", label: "Visited Home" },
      { type: "ghibli_exit", label: "Exited Ghibli mode" },
    ]);
  });

  test("handles slightly out-of-order landing events, unpaired pageviews, and /projects + section_view pairing", () => {
    const t0 = Date.parse("2026-12-15T12:00:00.000Z");
    const at = (ms) => new Date(t0 + ms).toISOString();

    const journey = serializeSessionJourney({
      startedAt: at(0),
      entryPage: "/#work",
      pageViews: [
        { path: "/#work", viewedAt: at(200) },
        { path: "/#writing", viewedAt: at(8_000) },
        { path: "/projects", viewedAt: at(16_000) },
        { path: "/#resume", viewedAt: at(24_000) },
      ],
      events: [
        // Arrived 200ms before initial pageview
        { name: "section_view", properties: { target: "work" }, createdAt: at(0) },
        // Unpaired /#writing pageview has no event -> stays "Visited Writing"
        { name: "section_view", properties: { target: "work" }, createdAt: at(16_100) },
        { name: "section_view", properties: { target: "resume" }, createdAt: at(24_100) },
        { name: "resume_request", properties: { target: "resume_form" }, createdAt: at(30_000) },
      ],
    });

    expect(journey.entryPage).toBe("/work");
    expect(journey.actions.map((a) => ({ type: a.type, label: a.label }))).toEqual([
      { type: "pageview", label: "Landed on Work" },
      { type: "pageview", label: "Visited Writing" },
      { type: "section_view", label: "Viewed Work" },
      { type: "section_view", label: "Viewed Resume" },
      { type: "resume_request", label: "Requested resume (Resume Form)" },
    ]);
  });
});
