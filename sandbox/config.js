/* SOS Crew – site settings. Copyright (c) 2026 NE Prints & Design, LLC. All rights reserved.
 * API is the Apps Script web app. It is not a secret (it is in every email link). */
window.SOS = {
  API: 'https://script.google.com/macros/s/AKfycbxa7heMnGVHLrt6Ux3axapfmfXvIzlehH4YXwMr3mgDpWXUEkD4bZisbcRWsAsYoo-x/exec',
  ENV: 'SANDBOX',
  MEALS: true,                    // Jimmy John's meal pre-orders: off on live for now (Nick, Dec 10); publish-site.sh turns it on in /sandbox/
  TICKETS: true,                   // ticket table sales go to the Ticket Sales tab (live since Dec 23); false makes /tickets/ a plain calculator
  ASSIGN: true,                   // Admin > Assign board: sandbox only for now (Nick, Dec 23); publish-site.sh turns it on in /sandbox/
  NAME: 'SOS Crew',                // shown before sign-in; after sign-in the sheet's "App name" setting wins
  EVENT: 'Edgewood Showcase of Spins',
  CONTACT: 'edgewood.wg.comp@gmail.com',
  GOOGLE_CLIENT_ID: '1056188204433-sbj2a7s0rlpbv9vprpeei39pjjp09c4h.apps.googleusercontent.com'   // Google sign-in (not a secret); the sheet's Settings value wins
};
