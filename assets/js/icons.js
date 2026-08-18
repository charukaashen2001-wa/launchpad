/**
 * Fixed set of service icons. Admins pick from this list by key — we never
 * accept raw SVG/HTML from the dashboard, which keeps the public site safe
 * from stored-XSS via the services table.
 */
window.LaunchpadIcons = {
  design: '<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
  brand: '<path d="M4 4h16v4H4zM4 12h10v8H4zM17 12h3v8h-3z"/>',
  dev: '<path d="M8 9l-5 3 5 3M16 9l5 3-5 3M13 5l-2 14"/>',
  growth: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  rocket: '<path d="M12 2L4 14h5v8l8-12h-5V2z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  shield: '<path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z"/>',
  globe: '<path d="M12 2a15 15 0 010 20M12 2a15 15 0 000 20M2 12h20M12 2a10 10 0 000 20 10 10 0 000-20z"/>'
};

window.LaunchpadIcons.keys = Object.keys(window.LaunchpadIcons);

window.LaunchpadIcons.svg = function (key) {
  var paths = window.LaunchpadIcons[key] || window.LaunchpadIcons.design;
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' + paths + '</svg>';
};
