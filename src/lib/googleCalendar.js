import { COUNCIL_ROSTER } from './roster';

const GCAL_TOKEN_KEY = 'councilflow_gcal_token';

export function getGoogleCalendarToken() {
  return sessionStorage.getItem(GCAL_TOKEN_KEY);
}

export function setGoogleCalendarToken(token) {
  if (token) {
    sessionStorage.setItem(GCAL_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(GCAL_TOKEN_KEY);
  }
}

export function getAttendeesForScope(department, notifyScope = 'track') {
  const members =
    notifyScope === 'all'
      ? COUNCIL_ROSTER
      : COUNCIL_ROSTER.filter(
          (m) => m.department === department || m.role === 'core_council' || m.role === 'gs_control'
        );

  const uniqueEmails = new Set();
  const attendees = [];
  for (const m of members) {
    const email = (m.email || '').toLowerCase();
    if (!email || email.endsWith('@councilflow.app') || uniqueEmails.has(email)) continue;
    uniqueEmails.add(email);
    attendees.push({ email, displayName: m.name });
  }
  return attendees;
}

function toISOWithIST(dateStr, timeStr) {
  const cleanTime = timeStr && timeStr.length === 5 ? `${timeStr}:00` : '10:00:00';
  return `${dateStr}T${cleanTime}+05:30`;
}

export async function createGoogleCalendarInvite(event, accessToken, notifyScope = 'track') {
  if (!accessToken) {
    return { synced: false, reason: 'no_token' };
  }

  const attendees = getAttendeesForScope(event.department, notifyScope);
  const body = {
    summary: `[${event.department}] ${event.title}`,
    location: event.location || 'GLA / Campus',
    description: `${event.description || ''}\n\nTrack: ${event.department}\nOwner: ${event.assignee || 'Council Team'}\nPriority: ${event.priority || 'Medium'}\n\nSynced from CouncilFlow (NHRDN Mathura 2026).`.trim(),
    start: {
      dateTime: toISOWithIST(event.date, event.startTime),
      timeZone: 'Asia/Kolkata',
    },
    end: {
      dateTime: toISOWithIST(event.date, event.endTime || event.startTime),
      timeZone: 'Asia/Kolkata',
    },
    attendees,
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 1440 }, // 24 hours (1 day) before
        { method: 'email', minutes: 1440 },
        { method: 'popup', minutes: 120 },  // 2 hours before
        { method: 'email', minutes: 120 },
      ],
    },
  };

  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Google Calendar API error (${res.status})`;
    throw new Error(msg);
  }

  return {
    synced: true,
    googleEventId: data.id,
    googleEventLink: data.htmlLink,
    attendeeCount: attendees.length,
  };
}

export function buildGoogleCalendarTemplateUrl(event) {
  const startCompact = `${event.date.replace(/-/g, '')}T${(event.startTime || '10:00').replace(':', '')}00`;
  const endCompact = `${event.date.replace(/-/g, '')}T${(event.endTime || '11:00').replace(':', '')}00`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[${event.department}] ${event.title}`,
    dates: `${startCompact}/${endCompact}`,
    ctz: 'Asia/Kolkata',
    location: event.location || '',
    details: `${event.description || ''}\n\nTrack: ${event.department} | Owner: ${event.assignee || ''}`.trim(),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadEventIcs(event) {
  const startCompact = `${event.date.replace(/-/g, '')}T${(event.startTime || '10:00').replace(':', '')}00`;
  const endCompact = `${event.date.replace(/-/g, '')}T${(event.endTime || '11:00').replace(':', '')}00`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CouncilFlow//NHRDN 2026//EN',
    'BEGIN:VEVENT',
    `UID:${event.id || Date.now()}@councilflow.app`,
    `SUMMARY:[${event.department}] ${event.title}`,
    `DTSTART;TZID=Asia/Kolkata:${startCompact}`,
    `DTEND;TZID=Asia/Kolkata:${endCompact}`,
    `LOCATION:${(event.location || '').replace(/\n/g, ' ')}`,
    `DESCRIPTION:${(event.description || '').replace(/\n/g, '\\n')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder: 1 day before event',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-PT2H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Reminder: 2 hours before event',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(event.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
