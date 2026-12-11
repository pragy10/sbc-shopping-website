// Fallback for Android "Share → SB Admin" if the admin's service worker isn't active yet.
// The photos can't be kept here, so we open the Add product screen and ask to pick them.
export const onRequestPost = ({ request }) =>
  Response.redirect(new URL('/admin/add?shared=missed', request.url).href, 303)
