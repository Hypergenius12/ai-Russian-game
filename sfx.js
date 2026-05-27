// sfx.js - Procedural Sound Effects using Web Audio API

class SFXEngine {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.value = 0.3;
        this.masterVolume.connect(this.ctx.destination);
    }

    playTone(freq, type, duration, vol = 1, slideFreq = null) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        if (slideFreq) {
            osc.frequency.exponentialRampToValueAtTime(slideFreq, this.ctx.currentTime + duration);
        }
        
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        
        osc.connect(gain);
        gain.connect(this.masterVolume);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playNoise(duration, vol = 1) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        // Filter for more 'crunchy' sound
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1000;
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);
        
        noise.start();
    }

    step() {
        this.playTone(150, 'triangle', 0.1, 0.5, 50);
    }

    uiClick() {
        this.playTone(800, 'sine', 0.05, 0.3, 1200);
    }

    uiError() {
        this.playTone(200, 'sawtooth', 0.15, 0.4, 100);
    }

    gather() {
        this.playTone(400, 'square', 0.1, 0.3, 600);
        setTimeout(() => this.playNoise(0.1, 0.5), 50);
    }

    hit() {
        this.playNoise(0.2, 1.0);
        this.playTone(100, 'sawtooth', 0.2, 0.8, 50);
    }

    push() {
        this.playNoise(0.3, 0.5);
        this.playTone(80, 'square', 0.3, 0.8, 40);
    }
    
    alien() {
        this.playTone(600, 'sine', 0.3, 0.5, 900);
        setTimeout(() => this.playTone(800, 'triangle', 0.2, 0.5, 400), 100);
    }
}

// Initialize on first click to comply with browser autoplay policies
let sfxInit = false;
window.addEventListener('click', () => {
    if (!sfxInit) {
        window.sfx = new SFXEngine();
        sfxInit = true;
    }
}, { once: true });
window.addEventListener('keydown', () => {
    if (!sfxInit) {
        window.sfx = new SFXEngine();
        sfxInit = true;
    }
}, { once: true });
