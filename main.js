const videoElement = document.getElementById('webcam');
const drawingCanvas = document.getElementById('drawing-canvas');
const overlayCanvas = document.getElementById('overlay-canvas');
const startBtn = document.getElementById('start-btn');
const welcomeOverlay = document.getElementById('welcome-overlay');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const clearBtn = document.getElementById('clear-btn');
const downloadBtn = document.getElementById('download-btn');
const brushSizeSlider = document.getElementById('brush-size');

const ctx = drawingCanvas.getContext('2d');
const overlayCtx = overlayCanvas.getContext('2d');

let isDrawing = false;
let lastX = 0;
let lastY = 0;
let currentColor = '#38bdf8';
let brushSize = 5;


// Initialize Canvases
function resizeCanvases() {
    drawingCanvas.width = window.innerWidth;
    drawingCanvas.height = window.innerHeight;
    overlayCanvas.width = window.innerWidth;
    overlayCanvas.height = window.innerHeight;
    
    // Set line settings
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
}

window.addEventListener('resize', resizeCanvases);
resizeCanvases();

// Color selection
document.querySelectorAll('.color-dot').forEach(dot => {
    dot.addEventListener('click', () => {
        document.querySelector('.color-dot.active').classList.remove('active');
        dot.classList.add('active');
        currentColor = dot.dataset.color;
    });
});

// Clear canvas
clearBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
});



brushSizeSlider.addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value);
});

downloadBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'air-canvas-masterpiece.png';
    link.href = drawingCanvas.toDataURL();
    link.click();
});

// Gesture detection helper
function getDistance(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

function onResults(results) {
    // Clear overlay
    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0]; // Take first hand
        
        // Landmark indices: 
        // 8: Index finger tip
        // 12: Middle finger tip
        const indexTip = landmarks[8];
        const middleTip = landmarks[12];
        
        // Map landmarks to canvas coordinates (inverted X for mirroring)
        const x = (1 - indexTip.x) * drawingCanvas.width;
        const y = indexTip.y * drawingCanvas.height;
        
        // Detect "fingers joined" gesture
        const distance = getDistance(indexTip, middleTip);
        const threshold = 0.05; // Adjust this sensitivity
        
        if (distance < threshold) {
            if (!isDrawing) {
                isDrawing = true;
                lastX = x;
                lastY = y;
            } else {
                // Draw the neon line
                ctx.beginPath();
                ctx.strokeStyle = currentColor;
                ctx.lineWidth = brushSize;
                ctx.moveTo(lastX, lastY);
                ctx.lineTo(x, y);
                ctx.stroke();
                
                // Add a slight glow effect
                ctx.shadowBlur = 10;
                ctx.shadowColor = currentColor;

                lastX = x;
                lastY = y;
            }
        } else {
            isDrawing = false;
        }
        
        // Draw cursor overlay
        drawCursor(x, y, distance < threshold);
    } else {
        isDrawing = false;
    }
}



function drawCursor(x, y, active) {
    overlayCtx.beginPath();
    overlayCtx.arc(x, y, active ? 8 : 12, 0, Math.PI * 2);
    overlayCtx.strokeStyle = active ? '#fff' : currentColor;
    overlayCtx.lineWidth = 2;
    overlayCtx.stroke();
    
    if (active) {
        overlayCtx.fillStyle = currentColor;
        overlayCtx.fill();
    }
    
    // Add a ripple effect around the cursor
    overlayCtx.beginPath();
    overlayCtx.arc(x, y, active ? 15 : 20, 0, Math.PI * 2);
    overlayCtx.strokeStyle = active ? currentColor : 'rgba(255,255,255,0.2)';
    overlayCtx.setLineDash([5, 5]);
    overlayCtx.stroke();
    overlayCtx.setLineDash([]);
}

// MediaPipe Setup
const hands = new Hands({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    }
});

hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.7
});

hands.onResults(onResults);

// Camera Setup
const camera = new Camera(videoElement, {
    onFrame: async () => {
        await hands.send({image: videoElement});
    },
    width: 1280,
    height: 720
});

// Start Experience
startBtn.addEventListener('click', async () => {
    welcomeOverlay.style.opacity = '0';
    setTimeout(() => welcomeOverlay.style.display = 'none', 500);
    
    statusText.innerText = 'Initializing...';
    statusDot.style.background = '#fbbf24';
    
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Browser does not support camera access');
        }
        
        await camera.start();
        statusDot.classList.add('online');
        statusText.innerText = 'Live & Ready';
    } catch (err) {
        console.error('Camera Start Error:', err);
        statusText.innerText = `Error: ${err.message || 'Camera blocked'}`;
        statusDot.style.background = '#ef4444';
        
        // Add a helpful hint to the user
        const hint = document.createElement('div');
        hint.style.cssText = 'position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(0,0,0,0.8); padding: 2rem; border-radius: 1rem; text-align: center; z-index: 1000;';
        hint.innerHTML = `
            <h3 style="color: #ef4444; margin-bottom: 1rem;">Camera Access Required</h3>
            <p style="margin-bottom: 1rem;">Please make sure to:</p>
            <ul style="text-align: left; display: inline-block; margin-bottom: 1rem;">
                <li>Click "Allow" when prompted for camera access.</li>
                <li>Check if another app is using your camera.</li>
                <li>Ensure you are using a modern browser (Chrome/Edge/Firefox).</li>
            </ul>
            <br>
            <button onclick="location.reload()" style="background: var(--accent); border: none; padding: 0.5rem 1rem; border-radius: 0.5rem; cursor: pointer;">Try Again</button>
        `;
        document.body.appendChild(hint);
    }
});
