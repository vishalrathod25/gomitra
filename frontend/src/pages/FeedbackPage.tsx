import { CheckCircle2, Send } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface FeedbackEntry {
  id: string;
  name: string;
  category: string;
  message: string;
  submittedAt: string;
}

const FEEDBACK_KEY = 'gomitra_feedback_local_v1';

export function FeedbackPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('route_accuracy');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setError('Please enter at least 10 characters so we can act on your feedback.');
      return;
    }

    setError(null);
    try {
      const existingRaw = window.localStorage.getItem(FEEDBACK_KEY);
      const existing = existingRaw ? (JSON.parse(existingRaw) as FeedbackEntry[]) : [];
      const entry: FeedbackEntry = {
        id: `${Date.now()}`,
        name: name.trim() || 'Anonymous',
        category,
        message: trimmed,
        submittedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(
        FEEDBACK_KEY,
        JSON.stringify([entry, ...existing].slice(0, 20))
      );
    } catch {
      // Ignore storage errors
    }

    setSubmitted(true);
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-wider text-[#E77B45]">
          Feedback
        </p>
        <h1 className="mt-2 font-['Manrope'] text-3xl font-extrabold text-[#173F35]">
          Help improve GoMitra for Pune.
        </h1>
        <p className="mt-2 text-sm text-[#5C6661]">
          Spot a missing PMPML bus stop, inaccurate fare estimate, or an idea
          for a better commute comparison? Share it below.
        </p>

        {submitted && (
          <div
            role="status"
            className="mt-6 flex items-start gap-2.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3 text-sm text-[#0F7655]"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Thank you for your feedback.</p>
              <p className="mt-0.5 text-xs">
                Your submission has been recorded locally in this prototype
                browser session (no external server transmission yet).
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="gm-card mt-6 space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="fb-name"
                className="mb-1.5 block text-xs font-semibold text-[#252B28]"
              >
                Name (optional)
              </label>
              <input
                id="fb-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Rohan Kulkarni"
                className="w-full rounded-lg border border-[#DAD6C8] bg-white px-3 py-2.5 text-sm text-[#252B28] outline-none focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
              />
            </div>

            <div>
              <label
                htmlFor="fb-email"
                className="mb-1.5 block text-xs font-semibold text-[#252B28]"
              >
                Email (optional)
              </label>
              <input
                id="fb-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-[#DAD6C8] bg-white px-3 py-2.5 text-sm text-[#252B28] outline-none focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="fb-category"
              className="mb-1.5 block text-xs font-semibold text-[#252B28]"
            >
              Topic
            </label>
            <select
              id="fb-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-[#DAD6C8] bg-white px-3 py-2.5 text-sm text-[#252B28] outline-none focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
            >
              <option value="route_accuracy">Route or bus-number accuracy</option>
              <option value="fare_estimate">Fare or duration estimate</option>
              <option value="usability">Interface &amp; map usability</option>
              <option value="feature_request">Feature suggestion</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="fb-message"
              className="mb-1.5 block text-xs font-semibold text-[#252B28]"
            >
              Message <span className="text-[#E77B45]">*</span>
            </label>
            <textarea
              id="fb-message"
              rows={5}
              required
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Tell us about the route, bus stop, or suggestion…"
              className="w-full rounded-lg border border-[#DAD6C8] bg-white px-3 py-2.5 text-sm text-[#252B28] outline-none focus:border-[#173F35] focus:ring-2 focus:ring-[#173F35]/15"
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-[#B8432E]">
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-[11px] text-[#5C6661]">
              Prototype notice: feedback is saved locally in your browser.
            </span>
            <button
              type="submit"
              className="gm-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
            >
              <Send className="h-4 w-4" />
              Submit Feedback
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
