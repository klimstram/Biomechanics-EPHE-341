/* Which lectures, review decks and tools the course page lists.
   Written by admin.html at the top of the repository; you should not need to
   edit it by hand.

   hidden  the `path` of every deck (from hub/lectures.js) that is NOT listed.
           A deck not named here is shown, so a new lecture appears by default.
   tools   false hides that tool's card; missing or true shows it.

   Hidden only means "not listed on the course page and not found by its
   search". Anyone with a direct link can still open it. */
window.EPHE341_VISIBLE = {
  saved: '',
  hidden: [],
  tools: { 'tutor': true, 'work-loop': true }
};
