// Shared audio instances (files live in /public). All playback respects the "Sound effects" preference.
export const chestOpenSound = new Audio('/chestOpen.mp3');
export const chestCloseSound = new Audio('/chestClose.mp3');
export const fireSound = new Audio('/fire.mp3');
export const fireworkSound = new Audio('/fw.mp3');
export const hoverSound = new Audio('/click.mp3');

fireSound.loop = true;
fireSound.volume = 0.5;
hoverSound.volume = 0.4;

let enabled = true;
export const setSoundEnabled = (value) => {
  enabled = value;
  if (!value) fireSound.pause();
};

export const safePlay = (audio) => {
  if (!enabled) return;
  const p = audio.play();
  if (p && p.catch) p.catch(() => {});
};
