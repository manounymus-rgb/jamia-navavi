# JAMIA LIVE announcement management

Homepage-only announcement bubble. No active poster is shipped by default. To publish, upload an approved image to jamia-live/ and add an entry to jamia-live.json. Use unique IDs for each new poster or revision; use ISO 8601 dates with timezone. Example (not active, replace every placeholder):

    {
      "id": "example-2026-01",
      "enabled": false,
      "title": "Announcement title",
      "image": "/jamia-live/example.webp",
      "alt": "Accessible description of poster text",
      "description": "Optional summary",
      "publishAt": "2026-12-15T00:00:00+05:30",
      "expiresAt": "2026-12-31T23:59:59+05:30",
      "priority": 0,
      "link": "/news.html",
      "linkLabel": "View details"
    }

The image must be served from the same site. Set enabled to true only after approval. Publish/expiry dates are optional; higher priority displays first. The site checks data on entry and once per minute while open. The first unread and unhandled poster can auto-open after 12 seconds; opening manually or automatically suppresses auto-open for that batch. Viewing individual posters clears their unread state. Dismissal and position are local to the browser; clearing site data resets them. No backend or admin UI is included. No user tracking or external API is used.
