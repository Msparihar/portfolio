'use client';

import { useId, useState } from 'react';
import styles from './ResumeRequest.module.css';
import portfolio from '@/config/portfolio.json';
import { trackEvent } from '@/lib/analyticsClient';

export default function ResumeRequest() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    setError('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'resume-request', email: email.trim() }),
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) throw new Error(result.error || 'Your request could not be sent. Please try again.');
      setState('sent');
      trackEvent('resume_request', { target: 'resume_form' });
    } catch (failure) {
      setError(failure.message || 'Your request could not be sent. Please try again.');
      setState('idle');
    }
  }

  return <section className={styles.request} aria-label="Request résumé">
    <h3>Request my résumé</h3>
    <p>Leave your email to ask me for a copy. I review each request before sharing my résumé.</p>
    {state === 'sent' ? <p role="status" className={styles.success}>Your request was sent. I’ll review it and get back to you.</p> : <form onSubmit={submit} aria-busy={state === 'sending'}>
      <label htmlFor={id}>Your email</label>
      <input id={id} type="email" name="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} onChange={event => setEmail(event.target.value)} disabled={state === 'sending'} aria-describedby={`${id}-note${error ? ` ${id}-error` : ''}`} />
      <p id={`${id}-note`} className={styles.note}>This sends a request to me. It does not send an automatic email or attachment to you.</p>
      {error && <div id={`${id}-error`} role="alert" className={styles.error}><p>{error}</p><p>You can also <a href={`mailto:${portfolio.contact.email}?subject=R%C3%A9sum%C3%A9%20request`} data-analytics-event="contact_click" data-analytics-target="resume_email">email me to request a copy</a>.</p></div>}
      <button type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending request…' : 'Request résumé'}</button>
    </form>}
  </section>;
}
