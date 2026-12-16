import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export const ContactPage: React.FC = () => {
  const { settings } = useStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Sizing & Product Enquiry');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setFeedback('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus('error');
        setFeedback(data.error || 'Unable to submit enquiry.');
        return;
      }
      setStatus('success');
      setFeedback(data.message || 'Message received.');
      setFullName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch {
      setStatus('error');
      setFeedback('Network error. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <section className="bg-[#101010] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-2">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#D4AF37]">
            Studio &amp; Client Concierge
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase tracking-tight">
            Contact VELTE
          </h1>
          <p className="text-sm text-white/75 max-w-xl">
            Reach our Dar es Salaam studio for sizing advice, club kit partnerships, stockists,
            and international dispatch assistance.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#101010]/10 rounded-lg p-6 space-y-5">
            <h2 className="font-display text-2xl font-bold uppercase text-[#101010]">
              Direct Channels
            </h2>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#9A7B16] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#101010]">Studio Location</p>
                  <p className="text-[#101010]/70">
                    {settings.supportLocation || 'Dar es Salaam, Tanzania'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#9A7B16] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#101010]">Client Email</p>
                  <p className="text-[#101010]/70">
                    {settings.supportEmail || 'Configure in Store Settings'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MessageCircle className="w-4 h-4 text-[#9A7B16] mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-[#101010]">WhatsApp Order Line</p>
                  <p className="text-[#101010]/70">
                    {settings.whatsappNumber
                      ? settings.whatsappNumber
                      : 'Not yet configured by store administrator'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#101010]/10 rounded-lg p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold uppercase text-[#101010] mb-6">
            Send an Enquiry
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-semibold text-[#101010] mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-xs font-semibold text-[#101010] mb-1.5"
                >
                  Email Address *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="contact-phone"
                  className="block text-xs font-semibold text-[#101010] mb-1.5"
                >
                  Phone / WhatsApp (Optional)
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-semibold text-[#101010] mb-1.5"
                >
                  Topic
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 min-h-[44px] bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
                >
                  <option>Sizing &amp; Product Enquiry</option>
                  <option>Order &amp; Delivery Support</option>
                  <option>Wholesale &amp; Stockists</option>
                  <option>Press &amp; Collaborations</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="block text-xs font-semibold text-[#101010] mb-1.5"
              >
                Message *
              </label>
              <textarea
                id="contact-message"
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F7F6F2] border border-[#101010]/15 rounded-md text-sm"
              />
            </div>

            {feedback && (
              <div
                className={`text-sm flex items-center gap-2 p-3 rounded-md ${
                  status === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {status === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{feedback}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={status === 'submitting'}
              className="px-6 py-3 min-h-[46px] bg-[#101010] text-white hover:bg-[#D4AF37] hover:text-[#101010] transition-colors rounded-md text-xs font-bold uppercase tracking-[0.15em] cursor-pointer disabled:opacity-60"
            >
              {status === 'submitting' ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
