import { useParams } from 'react-router';

/* Template policies. Have these reviewed by a lawyer before launch. */
const DOCS: Record<string, { title: string; sections: [string, string][] }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['What we collect', 'Your name, email and password (stored only as a secure hash); your bookings and payment status; reviews you choose to post; and private notes you write in session rooms. Payment card and UPI details are handled by Razorpay and never reach our servers.'],
      ['What we do not collect', 'We do not record, transcribe or store session audio or video. Video travels directly between you and your therapist over an encrypted peer-to-peer connection. In-session chat messages are relayed but not stored.'],
      ['Session topics and AI', 'This is a prototype, and it does not log session topics today. When we launch, we plan to log only the topic of a session, such as anxiety or sleep, never what was said. We will ask for your clear consent before using topics to help train our own AI model for therapy. You can say no and still book, and you can withdraw your consent later.'],
      ['Who can see what', 'Your therapist sees your name, booking times and any note you add when booking. Your in-session notes are visible only to you. Our admin team can see booking and payment records to run the service and resolve disputes.'],
      ['Your rights', 'Under India’s Digital Personal Data Protection Act, 2023 you can ask for a copy of your personal data, correct it, or have it erased. Contact privacy@orbmind.example.'],
      ['Retention', 'Booking and payment records are kept for as long as required by tax and accounting law. Everything else is deleted on request or 24 months after your last activity.']
    ]
  },
  terms: {
    title: 'Terms of Service',
    sections: [
      ['The service', 'Orbmind is a marketplace that connects clients with independent, credential-checked mental-health professionals for offline and online sessions. This version is a prototype: the therapists are fictional and no real payments are taken. Therapists are responsible for the care they provide.'],
      ['Not for emergencies', 'Orbmind is not a crisis service. If you are at risk of harm, call Tele-MANAS on 14416 or 112, or go to your nearest hospital.'],
      ['Fees', 'Each therapist sets their own fee. You pay exactly that fee; Orbmind retains a platform share from the therapist’s fee and adds nothing on top.'],
      ['Cancellations & refunds', 'You may cancel up to 24 hours before a session for a full refund to your original payment method. Cancellations inside 24 hours are not refunded automatically — please contact your therapist. If a therapist cancels, you are always refunded in full. Refunds typically reach you within 5–7 working days.'],
      ['Conduct', 'Be respectful. We may suspend accounts that harass others, misuse the platform, or provide false credentials.']
    ]
  }
};

export default function Legal() {
  const { doc = 'privacy' } = useParams();
  const d = DOCS[doc] ?? DOCS.privacy;
  return (
    <article className="max-w-2xl mx-auto px-5 pt-32 pb-10">
      <h1 className="text-4xl sm:text-5xl font-medium tracking-[-0.04em]">{d.title}</h1>
      <p className="mt-3 text-sm text-ink-soft">Last updated {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
      <div className="mt-10 space-y-8">
        {d.sections.map(([h, b]) => (
          <section key={h} id={h.toLowerCase().includes('refund') ? 'refunds' : undefined}>
            <h2 className="text-xl font-semibold">{h}</h2>
            <p className="mt-2 text-ink-soft leading-relaxed">{b}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
