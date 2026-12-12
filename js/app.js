// Keep the subtle breathing animation paused while the page is not visible.
const waitingMessage = document.querySelector("#waiting-message");

if (waitingMessage) {
  const updateAnimation = () => {
    waitingMessage.style.animationPlayState = document.hidden ? "paused" : "running";
  };

  document.addEventListener("visibilitychange", updateAnimation);
  updateAnimation();
}
