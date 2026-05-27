// notebook.js - Manages the interactive drawing canvas

class Notebook {
    constructor() {
        this.canvas = document.getElementById('drawingCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.isDrawing = false;
        this.currentColor = '#2f3542';
        
        this.bindEvents();
        this.resizeCanvas();
        
        // Listen for when overlay is opened to ensure canvas is sized correctly
        window.addEventListener('notebookOpened', () => {
            this.resizeCanvas();
        });
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    bindEvents() {
        // Drawing events
        this.canvas.addEventListener('mousedown', this.startDrawing.bind(this));
        this.canvas.addEventListener('mousemove', this.draw.bind(this));
        this.canvas.addEventListener('mouseup', this.stopDrawing.bind(this));
        this.canvas.addEventListener('mouseleave', this.stopDrawing.bind(this));

        // Tool buttons
        document.getElementById('toolPencil').addEventListener('click', () => this.setColor('#2f3542'));
        document.getElementById('toolRed').addEventListener('click', () => this.setColor('#c23616'));
        document.getElementById('toolErase').addEventListener('click', () => this.clearCanvas());
    }

    resizeCanvas() {
        // Save current content
        const data = this.ctx.getImageData(0, 0, this.canvas.width || 1, this.canvas.height || 1);
        
        // Match actual DOM size
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        // Subtract toolbar height approx 40px
        this.canvas.height = rect.height - 48; 
        
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.lineWidth = 3;
        
        // Restore content
        if (data && data.width > 1) {
            this.ctx.putImageData(data, 0, 0);
        }
    }

    setColor(color) {
        this.currentColor = color;
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    startDrawing(e) {
        this.isDrawing = true;
        this.draw(e); // draw single dot
    }

    draw(e) {
        if (!this.isDrawing) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        this.ctx.lineTo(x, y);
        this.ctx.strokeStyle = this.currentColor;
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
    }

    stopDrawing() {
        this.isDrawing = false;
        this.ctx.beginPath();
    }
}

window.notebook = new Notebook();
