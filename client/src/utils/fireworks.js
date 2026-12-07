import { fireworkSound, safePlay } from './sounds';

const COLORS = ['#ff0000', '#ffcc00', '#00ff00', '#00ffff', '#ff00ff', '#ffffff'];

function createExplosion(x, y) {
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'explosion-particle';
    p.style.backgroundColor = color;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    document.body.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const velocity = 50 + Math.random() * 100;
    const destX = Math.cos(angle) * velocity;
    const destY = Math.sin(angle) * velocity;
    const anim = p.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${destX}px, ${destY}px) scale(0)`, opacity: 0 },
      ],
      { duration: 1000, easing: 'cubic-bezier(0, .9, .57, 1)' }
    );
    anim.onfinish = () => p.remove();
  }
}

function createRocket() {
  const rocket = document.createElement('div');
  rocket.className = 'rocket';
  const startX = Math.random() * window.innerWidth;
  const targetY = Math.random() * (window.innerHeight * 0.5);
  rocket.style.left = `${startX}px`;
  rocket.style.top = `${window.innerHeight}px`;
  document.body.appendChild(rocket);

  const animation = rocket.animate(
    [
      { transform: 'translateY(0px)', opacity: 1 },
      { transform: `translateY(-${window.innerHeight - targetY}px)`, opacity: 1 },
    ],
    { duration: 800 + Math.random() * 400, easing: 'ease-out' }
  );
  animation.onfinish = () => {
    createExplosion(startX, targetY);
    rocket.remove();
  };
}

export function launchRockets(count = 8) {
  for (let i = 0; i < count; i++) {
    setTimeout(() => {
      createRocket();
      const sfx = fireworkSound.cloneNode();
      sfx.volume = 0.5;
      safePlay(sfx);
    }, i * 200);
  }
}
