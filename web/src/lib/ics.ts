/** Build and download an .ics calendar file for a session. */
export function downloadIcs(opts: { title: string; start: string; end: string; description: string; url: string; uid: string; location?: string }) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s: string) => s.replace(/[\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Aetheria//Sessions//EN', 'BEGIN:VEVENT',
    `UID:${opts.uid}@aetheria`, `DTSTAMP:${stamp(new Date().toISOString())}`, `DTSTART:${stamp(opts.start)}`, `DTEND:${stamp(opts.end)}`,
    `SUMMARY:${esc(opts.title)}`, `DESCRIPTION:${esc(opts.description)}`, `URL:${opts.url}`,
    ...(opts.location ? [`LOCATION:${esc(opts.location)}`] : []),
    'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Your session starts in 15 minutes', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'aetheria-session.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
