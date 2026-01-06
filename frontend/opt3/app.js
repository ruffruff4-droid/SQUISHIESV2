// Pop sound effect using Web Audio API
function playPopSound() {
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  
  oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
  oscillator.frequency.exponentialRampToValueAtTime(400, audioContext.currentTime + 0.1);
  
  gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
  
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.1);
}

// Squish sound effect
function playSquishSound() {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.setValueAtTime(600, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(200, audioContext.currentTime + 0.15);
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.15);
  } catch (e) {
    console.log('Audio not supported');
  }
}

// Success sound effect
function playSuccessSound() {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.setValueAtTime(523.25, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(659.25, audioContext.currentTime + 0.1);
    oscillator.frequency.setValueAtTime(783.99, audioContext.currentTime + 0.2);
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.4);
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.4);
  } catch (e) {
    console.log('Audio not supported');
  }
}

// Confetti effect (for index.html)
function triggerConfetti() {
  if (typeof confetti !== 'undefined') {
    playPopSound();
    
    confetti({
      particleCount: 50,
      spread: 60,
      origin: { y: 0.7 },
      colors: ['#ec799a', '#2dd4bf', '#fbbf24', '#a855f7']
    });
  }
}

// Confetti effect for products page
function triggerProductConfetti() {
  if (typeof confetti !== 'undefined') {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#ec799a', '#4fd1c5', '#fbbf24', '#f9a8d4']
    });
    playSquishSound();
  }
}

// Contact form handler
function handleSubmit(e) {
  e.preventDefault();
  
  // Hide form, show thank you
  const contactForm = document.getElementById('contactForm');
  const thankYou = document.getElementById('thankYou');
  
  if (contactForm && thankYou) {
    contactForm.style.display = 'none';
    thankYou.style.display = 'block';
    
    // Trigger confetti
    if (typeof confetti !== 'undefined') {
      confetti({
        particleCount: 150,
        spread: 100,
        origin: { y: 0.6 },
        colors: ['#ec799a', '#4fd1c5', '#fbbf24', '#f9a8d4']
      });
    }
    
    // Play success sound
    playSuccessSound();
  }
}

// Make functions globally available
window.triggerConfetti = triggerConfetti;
window.triggerProductConfetti = triggerProductConfetti;
window.handleSubmit = handleSubmit;
window.playPopSound = playPopSound;
window.playSquishSound = playSquishSound;
window.playSuccessSound = playSuccessSound;

