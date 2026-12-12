// Keep the subtle breathing animation paused only while the page is truly
// off-screen. Uses a class instead of setting `animationPlayState` inline, so
// the stylesheet keeps control of the shorthand and a stale "paused" state can
// never survive a load.
const waitingMessage = document.querySelector("#waiting-message");

if (waitingMessage) {
  const updateAnimation = () => {
    // document.hidden can be unreliable on mobile browsers and inside embedded
    // views, so the element itself is also checked: if it is being painted, the
    // animation runs regardless of what visibility reports.
    const offscreen =
      document.hidden === true &&
      waitingMessage.getBoundingClientRect().width === 0;

    waitingMessage.classList.toggle("is-paused", offscreen);
  };

  document.addEventListener("visibilitychange", updateAnimation);
  window.addEventListener("pageshow", updateAnimation);
  window.addEventListener("focus", updateAnimation);

  // Start from a clean, running state on every load, then re-check shortly
  // after paint (some mobile browsers report a transient hidden state).
  waitingMessage.classList.remove("is-paused");
  requestAnimationFrame(() => requestAnimationFrame(updateAnimation));
}
