"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, FileText, Github, House, Linkedin, Mail, PenLine, UserRound } from 'lucide-react';
import portfolio from '@/config/portfolio.json';
import ResumeRequest from '@/components/resume/ResumeRequest';
import { notifyRouteChange } from '@/lib/analyticsClient';
import { FALLBACK_AUDIENCE, formatAudienceCount, formatAudiencePeriod } from '@/lib/audience';
import LeafMark from './LeafMark';
import HomeSnow from './HomeSnow';
import { holidayEndsAt } from './holidayCutoff';
import { AppearanceIcon, DiagArrow, ProjectMark, SttGoMark } from './ProjectMarks';
import styles from './MobilePortfolio.module.css';

const THEME_STORAGE_KEY = 'mobile-portfolio-theme';
const audienceCountFormat = new Intl.NumberFormat('en-US');

function SantaHat() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer;

    function syncVisibility() {
      window.clearTimeout(timer);
      const remaining = holidayEndsAt - Date.now();
      setVisible(remaining > 0);
      if (remaining > 0) {
        timer = window.setTimeout(syncVisibility, Math.min(remaining, 2_147_483_647));
      }
    }

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);

  return visible && <img className={styles.santaHat} src="/images/mobile/santa-hat.webp" alt="" />;
}

const projects = portfolio.projects.filter(project => !project._disabled);
const blogs = portfolio.blogs || [];
const novelReader = projects.find(project => project.name === 'Novel Reader');
const novelWriting = projects.find(project => project.name.startsWith('Novel Writing'));
const slug = project => project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');

const SELECTED_WORK_CONFIG = [
  { name: 'STT-Go', note: 'Voice typing' },
  { name: 'Novel Reader' },
  { name: 'ReddiChat', note: 'Reddit search' },
];

let audienceRequest;

function loadAudience() {
  audienceRequest ??= fetch('/api/audience')
    .then(response => response.ok ? response.json() : null)
    .then(value => {
      if (!value || !Number.isSafeInteger(value.count) || value.count < 0) return FALLBACK_AUDIENCE;
      if (typeof value.startDate !== 'string' || typeof value.endDate !== 'string') return FALLBACK_AUDIENCE;
      formatAudiencePeriod(value);
      return value;
    })
    .catch(() => FALLBACK_AUDIENCE);
  return audienceRequest;
}

const selectedWork = SELECTED_WORK_CONFIG
  .map(item => {
    const project = projects.find(candidate => candidate.name === item.name);
    return project ? { ...item, project, slug: slug(project) } : null;
  })
  .filter(Boolean);

const selectedSet = new Set(selectedWork.map(item => item.project));
const orderedProjects = [
  ...selectedWork.map(item => item.project),
  ...projects.filter(project => !selectedSet.has(project)),
];

const summaries = {
  'STT-Go': 'Offline push-to-talk voice typing for Mac and Windows.',
  'Novel Reader': 'Free web reader across 33,000+ novels and 20M chapters.',
  ReddiChat: 'Answers grounded in live Reddit discussions.',
  [novelWriting?.name]: 'A fine-tuned LLaMA 3.1 model for fiction.',
};

const VALID_VIEWS = new Set(['home', 'work', 'writing', 'about', 'experience', 'contact', 'resume', 'menu']);

const QUERY_MAP = {
  projects: 'work',
  work: 'work',
  blog: 'writing',
  writing: 'writing',
  about: 'about',
  me: 'about',
  contact: 'contact',
  experience: 'experience',
  resume: 'resume',
};

const SKILL_LABELS = {
  languages: 'Languages',
  frameworks: 'Frameworks',
  tools: 'Tools',
  ai_ml: 'AI & machine learning',
};

function readLocation() {
  if (typeof window === 'undefined') return 'home';
  const rawHash = window.location.hash.slice(1).toLowerCase();
  const hash = rawHash === 'me' ? 'about' : rawHash;
  if (VALID_VIEWS.has(hash)) return hash;
  if (hash.startsWith('project/')) {
    const targetSlug = hash.slice(8);
    return projects.some(project => slug(project) === targetSlug) ? `project/${targetSlug}` : 'work';
  }
  const app = new URLSearchParams(window.location.search).get('app')?.toLowerCase();
  return QUERY_MAP[app] || 'home';
}

function formatDate(dateString) {
  if (!dateString) return '';
  const parsed = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function displayProjectName(project) {
  return project === novelWriting ? 'Novel Writing AI' : project.name;
}

function ProjectMedia({ project, detail = false }) {
  const [failed, setFailed] = useState(false);

  if (!project.image || failed) {
    return (
      <span
        className={`${styles.fallbackTile} ${detail ? styles.fallbackTileDetail : ''}`}
        role="img"
        aria-label={`${project.name} preview`}
      >
        <ProjectMark name={project.name} size={detail ? 36 : 24} />
        <span>{displayProjectName(project)}</span>
      </span>
    );
  }

  const onError = () => setFailed(true);

  if (/\.(webm|mp4)$/i.test(project.image)) {
    return detail ? (
      <video
        className={styles.projectImage}
        src={project.image}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-label={`${project.name} preview`}
        onError={onError}
      />
    ) : (
      <img
        className={styles.projectImage}
        src={`/images/mobile/${project.image.split('/').pop().replace(/\.(webm|mp4)$/i, '.webp')}`}
        alt={`${project.name} preview`}
        loading="lazy"
        decoding="async"
        onError={onError}
      />
    );
  }

  return (
    <img
      className={styles.projectImage}
      src={project.image}
      alt={`${project.name} preview`}
      loading="lazy"
      decoding="async"
      onError={onError}
    />
  );
}

function ExternalLink({ href, children, className, analyticsTarget, analyticsEvent = 'external_click' }) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      data-analytics-event={analyticsTarget ? analyticsEvent : undefined}
      data-analytics-target={analyticsTarget}
    >
      {children}
      <DiagArrow size={15} className={styles.inlineArrow} />
    </a>
  );
}

export default function MobilePortfolio({ onLaunchOs }) {
  const [view, setView] = useState('home');
  const [theme, setTheme] = useState('dark');
  const [activeTag, setActiveTag] = useState('All');
  const [audience, setAudience] = useState(FALLBACK_AUDIENCE);
  const containerRef = useRef(null);
  const subHeadingRef = useRef(null);
  const returnFocusRef = useRef(null);
  const previousViewRef = useRef('home');

  useEffect(() => {
    let mounted = true;
    loadAudience().then(value => {
      if (mounted) setAudience(value);
    });
    return () => { mounted = false; };
  }, []);

  const selectedProject = view.startsWith('project/')
    ? projects.find(project => slug(project) === view.slice(8)) || null
    : null;

  const isHome = view === 'home';
  const activeNav = view === 'work' || selectedProject
    ? 'work'
    : view === 'writing'
      ? 'writing'
      : ['about', 'experience', 'contact', 'resume', 'menu'].includes(view)
        ? 'about'
        : null;

  const githubUrl = portfolio.socials.find(s => s.platform === 'GitHub')?.url || `https://${portfolio.contact.github}`;
  const linkedinUrl = portfolio.socials.find(s => s.platform === 'LinkedIn')?.url || `https://${portfolio.contact.linkedin}`;
  const hashnodeUrl = portfolio.socials.find(s => s.platform === 'Hashnode')?.url;

  const writingTags = useMemo(() => {
    const counts = new Map();
    blogs.forEach(post => {
      (post.tags || []).forEach(tag => counts.set(tag, (counts.get(tag) || 0) + 1));
    });
    const topTags = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag)
      .slice(0, 5);
    return ['All', ...topTags];
  }, []);

  const filteredBlogs = useMemo(() => {
    if (activeTag === 'All') return blogs;
    return blogs.filter(post => (post.tags || []).includes(activeTag));
  }, [activeTag]);

  function navigate(next) {
    if (next === view) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('os');
      url.searchParams.delete('app');
      url.hash = next === 'home' ? '' : next;
      window.history.pushState(null, '', url);
      notifyRouteChange();
    }
    if (view === 'home' && next !== 'home') {
      returnFocusRef.current = document.activeElement;
    }
    setView(next);
  }

  function toggleTheme() {
    setTheme(current => {
      const next = current === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors in private browsing modes.
      }
      return next;
    });
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        setTheme(saved);
      }
    } catch {
      // Ignore storage read errors.
    }
  }, []);

  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    document.body.style.backgroundColor = theme === 'light' ? '#F6F8FC' : '#030405';
    return () => {
      document.body.style.backgroundColor = prevBg;
    };
  }, [theme]);

  useEffect(() => {
    const restore = () => setView(readLocation());
    restore();
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, []);

  useEffect(() => {
    if (previousViewRef.current !== view) {
      window.scrollTo(0, 0);
      if (view !== 'home') {
        subHeadingRef.current?.focus({ preventScroll: true });
      } else if (returnFocusRef.current?.isConnected) {
        returnFocusRef.current.focus({ preventScroll: true });
      }
      previousViewRef.current = view;
    }
  }, [view]);

  useEffect(() => {
    if (isHome) return;
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        const target = selectedProject ? 'work' : view === 'experience' ? 'about' : 'home';
        const url = new URL(window.location.href);
        url.searchParams.delete('os');
        url.searchParams.delete('app');
        url.hash = target === 'home' ? '' : target;
        window.history.pushState(null, '', url);
        notifyRouteChange();
        setView(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHome, selectedProject, view]);

  return (
    <div ref={containerRef} className={styles.portfolio} data-theme={theme}>
      {isHome && <HomeSnow />}
      <div className={styles.shell}>
        {isHome && (
          <div className={styles.masthead} aria-hidden="true">
            <img
              className={styles.mastheadImage}
              src="/images/mobile/blue-horizon-masthead.webp"
              width={1170}
              height={519}
              alt=""
              fetchPriority="high"
              decoding="async"
            />
            <div className={styles.mastheadFalloff} />
          </div>
        )}

        <header className={`${styles.header} ${!isHome ? styles.subHeader : ''}`}>
          <button
            type="button"
            className={styles.brand}
            onClick={() => navigate('home')}
            aria-current={isHome ? 'page' : undefined}
          >
            Manish Singh
          </button>

          <nav className={styles.nav} aria-label="Primary">
            <button
              type="button"
              className={`${styles.navLink} ${activeNav === 'work' ? styles.navLinkActive : ''}`}
              aria-current={activeNav === 'work' ? 'page' : undefined}
              onClick={() => navigate('work')}
            >
              Work
            </button>
            <button
              type="button"
              className={`${styles.navLink} ${activeNav === 'writing' ? styles.navLinkActive : ''}`}
              aria-current={activeNav === 'writing' ? 'page' : undefined}
              onClick={() => navigate('writing')}
            >
              Writing
            </button>
            <button
              type="button"
              className={`${styles.navLink} ${activeNav === 'about' ? styles.navLinkActive : ''}`}
              aria-current={activeNav === 'about' ? 'page' : undefined}
              onClick={() => navigate('about')}
            >
              About
            </button>
            {typeof onLaunchOs === 'function' && (
              <button
                type="button"
                className={styles.osButton}
                onClick={onLaunchOs}
              >
                <LeafMark className={styles.osIcon} />
                <span>Try Ghibli OS</span>
              </button>
            )}
            <button
              type="button"
              className={styles.themeButton}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-pressed={theme === 'light'}
            >
              <AppearanceIcon theme={theme} />
            </button>
          </nav>
        </header>

        <main className={styles.main}>
          {isHome && (
            <div className={styles.homeContent}>
              <section className={styles.intro} aria-label="Profile">
                <div className={styles.portraitWrap}>
                  <img
                    className={styles.portrait}
                    src="/images/mobile/blue-ink-portrait.webp"
                    width={180}
                    height={180}
                    alt="Manish Singh Parihar"
                    fetchPriority="high"
                  />
                  <SantaHat />
                </div>
                <div className={styles.introCopy}>
                  <p className={styles.greeting}>Hello, I’m</p>
                  <h1 className={styles.name}>Manish Singh Parihar</h1>
                  <p className={styles.role}>Founding AI Engineer</p>
                </div>
              </section>

              <p className={styles.bio}>
                At Stringify AI, I build voice agents that make and answer calls. I also built{' '}
                <button
                  type="button"
                  className={styles.inlineProjectButton}
                  onClick={() => navigate('project/stt-go')}
                  aria-label="View STT-Go project"
                >
                  <SttGoMark size={16} className={styles.inlineMark} />
                  STT-Go
                </button>{' '}
                for offline voice typing on Mac and Windows.
              </p>

              <p className={styles.socialLine}>
                Find me on{' '}
                <a className={styles.underlinedLink} href={githubUrl} target="_blank" rel="noopener noreferrer" data-analytics-event="external_click" data-analytics-target="github">
                  GitHub
                </a>
                ,{' '}
                <a className={styles.underlinedLink} href={linkedinUrl} target="_blank" rel="noopener noreferrer" data-analytics-event="external_click" data-analytics-target="linkedin">
                  LinkedIn
                </a>{' '}
                or{' '}
                <a className={styles.underlinedLink} href={`mailto:${portfolio.contact.email}`} data-analytics-event="contact_click" data-analytics-target="email">
                  email
                </a>
                .
              </p>

              <section className={styles.selectedSection} aria-labelledby="selected-work-heading">
                <div className={styles.sectionHeader}>
                  <h2 id="selected-work-heading" className={styles.sectionLabel}>Selected work</h2>
                  <button
                    type="button"
                    className={styles.allProjectsLink}
                    onClick={() => navigate('work')}
                  >
                    All projects
                  </button>
                </div>

                <ul className={styles.selectedList}>
                  {selectedWork.map(item => (
                    <li key={item.name}>
                      <button
                        type="button"
                        className={styles.selectedRow}
                        onClick={() => navigate(`project/${item.slug}`)}
                      >
                        <span className={styles.selectedLeft}>
                          <ProjectMark name={item.name} size={22} className={styles.projectMark} />
                          <span className={styles.selectedName}>{item.name}</span>
                        </span>
                        <span className={styles.selectedRight}>
                          <span className={styles.selectedNote}>
                            {item.project === novelReader ? formatAudienceCount(audience.count) : item.note}
                          </span>
                          <DiagArrow size={16} className={styles.rowArrow} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          {view === 'work' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                All projects
              </h1>
              <p className={styles.pageSubtitle}>
                Production voice systems, offline tools, and AI experiments.
              </p>

              <ul className={styles.projectList}>
                {orderedProjects.map(project => (
                  <li key={project.name}>
                    <button
                      type="button"
                      className={styles.projectCard}
                      onClick={() => navigate(`project/${slug(project)}`)}
                    >
                      <span className={styles.thumbnail}>
                        <ProjectMedia project={project} />
                      </span>
                      <span className={styles.projectCopy}>
                        <span className={styles.projectHeadingRow}>
                          <ProjectMark name={project.name} size={18} className={styles.projectMark} />
                          <strong>{displayProjectName(project)}</strong>
                        </span>
                        <span className={styles.projectSummary}>
                          {summaries[project.name] || project.techStack.slice(0, 3).join(' · ')}
                        </span>
                      </span>
                      <DiagArrow size={16} className={styles.rowArrow} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {selectedProject && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('work')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>All projects</span>
              </button>

              <div className={styles.detailHeader}>
                <ProjectMark name={selectedProject.name} size={28} className={styles.projectMark} />
                <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                  {displayProjectName(selectedProject)}
                </h1>
              </div>

              {summaries[selectedProject.name] && (
                <p className={styles.pageSubtitle}>{summaries[selectedProject.name]}</p>
              )}

              <div className={styles.detailMedia}>
                <ProjectMedia key={selectedProject.name} project={selectedProject} detail />
              </div>

              <p className={styles.prose}>{selectedProject.description}</p>
              {selectedProject === novelReader && (
                <p className={styles.prose}>
                  Cloudflare estimated {audienceCountFormat.format(audience.count)} unique visitors across manishsingh.tech
                  for {formatAudiencePeriod(audience)} (UTC). This includes all subdomains.
                  {audience === FALLBACK_AUDIENCE && ' This is the saved estimate.'}
                </p>
              )}

              <ul className={styles.tags} aria-label="Technologies">
                {selectedProject.techStack.map(skill => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>

              <div className={styles.actions}>
                {selectedProject.live && (
                  <ExternalLink
                    className={styles.primaryButton}
                    href={selectedProject.live}
                    analyticsTarget={`${slug(selectedProject)}-${selectedProject === novelWriting ? 'dataset' : 'live'}`}
                  >
                    {selectedProject === novelWriting
                      ? 'View dataset'
                      : selectedProject.live.includes('github.com')
                        ? 'View project'
                        : 'Visit project'}
                  </ExternalLink>
                )}
                {selectedProject.github && (
                  <ExternalLink
                    className={styles.secondaryLink}
                    href={selectedProject.github}
                    analyticsTarget={`${slug(selectedProject)}-${selectedProject === novelWriting ? 'model' : 'github'}`}
                  >
                    {selectedProject === novelWriting ? 'View model' : 'GitHub'}
                  </ExternalLink>
                )}
              </div>
            </section>
          )}

          {view === 'writing' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                Writing
              </h1>
              <p className={styles.pageSubtitle}>
                Practical engineering notes on fine-tuning, RAG evaluation, and local LLMs.
              </p>

              <div className={styles.filterBar} role="group" aria-label="Filter articles by topic">
                {writingTags.map(tag => (
                  <button
                    key={tag}
                    type="button"
                    className={`${styles.filterPill} ${activeTag === tag ? styles.filterPillActive : ''}`}
                    aria-pressed={activeTag === tag}
                    onClick={() => setActiveTag(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>

              <ul className={styles.articleList}>
                {filteredBlogs.map(post => (
                  <li key={post.slug}>
                    <a
                      className={styles.articleRow}
                      href={post.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-analytics-event="external_click"
                      data-analytics-target={`blog-${post.slug}`}
                    >
                      <div className={styles.articleMeta}>
                        <span>{formatDate(post.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.readTime} min read</span>
                      </div>
                      <div className={styles.articleTitleRow}>
                        <h2>{post.title}</h2>
                        <DiagArrow size={16} className={styles.rowArrow} />
                      </div>
                      <p className={styles.articleExcerpt}>{post.excerpt}</p>
                      <ul className={styles.miniTags} aria-label="Article topics">
                        {(post.tags || []).slice(0, 3).map(tag => (
                          <li key={tag}>{tag}</li>
                        ))}
                      </ul>
                    </a>
                  </li>
                ))}
              </ul>

              {hashnodeUrl && (
                <div className={styles.sectionFooter}>
                  <ExternalLink className={styles.accentLink} href={hashnodeUrl} analyticsTarget="hashnode">
                    More posts on Hashnode
                  </ExternalLink>
                </div>
              )}
            </section>
          )}

          {view === 'about' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>

              <div className={styles.aboutHero}>
                <div className={styles.portraitWrap}>
                  <img
                    className={styles.portrait}
                    src="/images/mobile/blue-ink-portrait.webp"
                    width={180}
                    height={180}
                    alt="Manish Singh Parihar"
                  />
                  <SantaHat />
                </div>
                <div>
                  <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.aboutName}>
                    Manish Singh Parihar
                  </h1>
                  <p className={styles.role}>Founding AI Engineer · Bengaluru, India</p>
                </div>
              </div>

              <p className={styles.prose}>{portfolio.bio}</p>

              <h2 className={styles.subHeading}>Core stack</h2>
              <ul className={styles.tags} aria-label="Core technologies">
                {['Python', 'React / Next.js', 'TypeScript', 'Voice agents', 'LangGraph', 'FastAPI', 'AWS'].map(skill => (
                  <li key={skill}>{skill}</li>
                ))}
              </ul>

              <h2 className={styles.subHeading}>More</h2>
              <ul className={styles.linkRows}>
                <li>
                  <button type="button" className={styles.linkRow} onClick={() => navigate('experience')}>
                    <span className={styles.linkRowText}>
                      <strong>Experience &amp; education</strong>
                      <small>Roles, skills, and academic background</small>
                    </span>
                    <DiagArrow size={16} className={styles.rowArrow} />
                  </button>
                </li>
                <li>
                  <button type="button" className={styles.linkRow} onClick={() => navigate('resume')}>
                    <span className={styles.linkRowText}>
                      <strong>Request résumé</strong>
                      <small>Private copy reviewed and shared by email</small>
                    </span>
                    <DiagArrow size={16} className={styles.accentArrow} />
                  </button>
                </li>
                <li>
                  <button type="button" className={styles.linkRow} onClick={() => navigate('contact')}>
                    <span className={styles.linkRowText}>
                      <strong>Get in touch</strong>
                      <small>{portfolio.contact.email}</small>
                    </span>
                    <DiagArrow size={16} className={styles.rowArrow} />
                  </button>
                </li>
              </ul>

              <div className={styles.socialRowList}>
                {portfolio.socials.map(social => (
                  <ExternalLink
                    key={social.platform}
                    className={styles.secondaryLink}
                    href={social.url}
                    analyticsTarget={social.platform.toLowerCase()}
                  >
                    {social.platform}
                  </ExternalLink>
                ))}
              </div>
            </section>
          )}

          {view === 'experience' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('about')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>About</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                Experience
              </h1>
              <p className={styles.pageSubtitle}>Roles, technical skills, and education.</p>

              <h2 className={styles.subHeading}>Roles</h2>
              <div className={styles.entryList}>
                {portfolio.experience.map(job => (
                  <article className={styles.entry} key={`${job.company}-${job.position}`}>
                    <div className={styles.entryHead}>
                      <h3>{job.position}</h3>
                      <span className={styles.entryMeta}>{job.company} · {job.duration}</span>
                    </div>
                    <p>{job.description}</p>
                  </article>
                ))}
              </div>

              <h2 className={styles.subHeading}>Skills</h2>
              <div className={styles.entryList}>
                {Object.entries(portfolio.skills).map(([category, list]) => (
                  <div className={styles.entry} key={category}>
                    <h3>{SKILL_LABELS[category] || category}</h3>
                    <p>{list.join(' · ')}</p>
                  </div>
                ))}
              </div>

              <h2 className={styles.subHeading}>Education</h2>
              <div className={styles.entryList}>
                {portfolio.education.map(item => (
                  <article className={styles.entry} key={item.degree || item.certification}>
                    <h3>{item.degree || item.certification}</h3>
                    <span className={styles.entryMeta}>{item.institution} · {item.year}</span>
                    {item.cgpa && <p>CGPA: {item.cgpa}</p>}
                  </article>
                ))}
              </div>

              <div className={styles.actions}>
                <button type="button" className={styles.primaryButton} onClick={() => navigate('resume')}>
                  Request résumé
                  <DiagArrow size={15} className={styles.inlineArrow} />
                </button>
                <button type="button" className={styles.secondaryLink} onClick={() => navigate('contact')}>
                  Get in touch
                </button>
              </div>
            </section>
          )}

          {view === 'contact' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                Get in touch
              </h1>
              <p className={styles.pageSubtitle}>Let’s make something useful.</p>
              <p className={styles.prose}>
                Have a project in mind, a question, or just want to say hello? Reach out directly by email or connect on GitHub and LinkedIn.
              </p>

              <ul className={styles.linkRows}>
                <li>
                  <a className={styles.linkRow} href={`mailto:${portfolio.contact.email}`} data-analytics-event="contact_click" data-analytics-target="email">
                    <Mail size={19} className={styles.rowIcon} aria-hidden="true" />
                    <span className={styles.linkRowText}>
                      <strong>Email</strong>
                      <small>{portfolio.contact.email}</small>
                    </span>
                    <DiagArrow size={16} className={styles.rowArrow} />
                  </a>
                </li>
                <li>
                  <a className={styles.linkRow} href={githubUrl} target="_blank" rel="noopener noreferrer" data-analytics-event="contact_click" data-analytics-target="github">
                    <Github size={19} className={styles.rowIcon} aria-hidden="true" />
                    <span className={styles.linkRowText}>
                      <strong>GitHub</strong>
                      <small>{portfolio.contact.github}</small>
                    </span>
                    <DiagArrow size={16} className={styles.rowArrow} />
                  </a>
                </li>
                <li>
                  <a className={styles.linkRow} href={linkedinUrl} target="_blank" rel="noopener noreferrer" data-analytics-event="contact_click" data-analytics-target="linkedin">
                    <Linkedin size={19} className={styles.rowIcon} aria-hidden="true" />
                    <span className={styles.linkRowText}>
                      <strong>LinkedIn</strong>
                      <small>{portfolio.contact.linkedin}</small>
                    </span>
                    <DiagArrow size={16} className={styles.rowArrow} />
                  </a>
                </li>
                <li>
                  <button type="button" className={styles.linkRow} onClick={() => navigate('resume')}>
                    <FileText size={19} className={styles.rowIcon} aria-hidden="true" />
                    <span className={styles.linkRowText}>
                      <strong>Request résumé</strong>
                      <small>Private copy reviewed before sharing</small>
                    </span>
                    <DiagArrow size={16} className={styles.accentArrow} />
                  </button>
                </li>
              </ul>
            </section>
          )}

          {view === 'resume' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                Résumé
              </h1>
              <div className={styles.resumeWrap}>
                <ResumeRequest />
              </div>
            </section>
          )}

          {view === 'menu' && (
            <section className={styles.subPage} aria-labelledby="subpage-heading">
              <button type="button" className={styles.backButton} onClick={() => navigate('home')}>
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Home</span>
              </button>
              <h1 id="subpage-heading" ref={subHeadingRef} tabIndex={-1} className={styles.pageTitle}>
                Explore
              </h1>
              <ul className={styles.linkRows}>
                {[
                  ['home', House, 'Home', 'Overview and selected work'],
                  ['work', BriefcaseBusiness, 'Work', 'All projects and experiments'],
                  ['writing', PenLine, 'Writing', 'Engineering guides and articles'],
                  ['about', UserRound, 'About', 'Background, stack, and links'],
                  ['experience', BriefcaseBusiness, 'Experience', 'Roles, skills, and education'],
                  ['contact', Mail, 'Contact', 'Start a conversation'],
                  ['resume', FileText, 'Résumé', 'Request a private copy by email'],
                ].map(([target, Icon, label, caption]) => (
                  <li key={target}>
                    <button type="button" className={styles.linkRow} onClick={() => navigate(target)}>
                      <Icon size={18} className={styles.rowIcon} aria-hidden="true" />
                      <span className={styles.linkRowText}>
                        <strong>{label}</strong>
                        <small>{caption}</small>
                      </span>
                      <DiagArrow size={16} className={styles.rowArrow} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerRule} />
          <div className={styles.footerRow}>
            <span className={styles.location}>Bengaluru, India</span>
            {view === 'resume' ? (
              <button
                type="button"
                className={styles.footerAction}
                onClick={() => navigate('contact')}
              >
                <span>Get in touch</span>
                <DiagArrow size={16} className={styles.accentArrow} />
              </button>
            ) : (
              <button
                type="button"
                className={styles.footerAction}
                onClick={() => navigate('resume')}
              >
                <span>Request résumé</span>
                <DiagArrow size={16} className={styles.accentArrow} />
              </button>
            )}
          </div>
        </footer>
      </div>
      <div className={styles.footerLake} aria-hidden="true" />
    </div>
  );
}
