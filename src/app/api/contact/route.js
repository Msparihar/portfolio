import { sendContactMessage } from '@/lib/email';

export async function POST(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return Response.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const resumeRequest = body.type === 'resume-request';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const { name, subject, message } = resumeRequest
      ? { name: '', subject: 'Résumé request', message: 'Please review this request and share your résumé if appropriate.' }
      : body;

    // Validate required fields
    if (!email || typeof message !== 'string' || !message.trim()) {
      return Response.json(
        { error: 'Email and message are required' },
        { status: 400 }
      );
    }

    // Basic email format validation
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?)+$/;
    if (email.length > 254 || !emailRegex.test(email) || /[\r\n]/.test(email)) {
      return Response.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    if ((name != null && (typeof name !== 'string' || name.length > 200)) ||
      (subject != null && (typeof subject !== 'string' || subject.length > 200 || /[\r\n]/.test(subject))) || message.length > 10000) {
      return Response.json({ error: 'Please shorten your message and check the form fields.' }, { status: 400 });
    }
    const result = await sendContactMessage({ name, email, subject, message });

    if (!result.success) {
      return Response.json(
        { error: result.error },
        { status: result.unconfigured ? 503 : 502 }
      );
    }

    return Response.json({ success: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof SyntaxError ? 'Invalid request body' : 'Your request could not be sent. Please try again.' },
      { status: error instanceof SyntaxError ? 400 : 500 }
    );
  }
}
