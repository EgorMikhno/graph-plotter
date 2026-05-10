// ==========================================
// 1. ІНІЦІАЛІЗАЦІЯ
// ==========================================
const canvas = document.getElementById('graphCanvas');
const ctx = canvas.getContext('2d');
const canvasWrapper = document.getElementById('canvasWrapper');

const functionInput = document.getElementById('functionInput');
const xMinInput = document.getElementById('xMinInput');
const xMaxInput = document.getElementById('xMaxInput');

const plotButton = document.getElementById('plotButton');
const clearButton = document.getElementById('clearButton');
const resetViewButton = document.getElementById('resetViewButton');
const fullscreenButton = document.getElementById('fullscreenButton');

// ГЛОБАЛЬНІ ЗМІННІ "КАМЕРИ"
let scale = 40;       
let offsetX = 0;      
let offsetY = 0;      

let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

// ==========================================
// 2. ФУНКЦІЇ ПЕРЕТВОРЕННЯ КООРДИНАТ
// ==========================================
function worldToScreenX(worldX) { return worldX * scale + offsetX; }
function worldToScreenY(worldY) { return offsetY - worldY * scale; }
function screenToWorldX(screenX) { return (screenX - offsetX) / scale; }
function screenToWorldY(screenY) { return (offsetY - screenY) / scale; }

// ==========================================
// 3. МАЛЮВАННЯ
// ==========================================
function resizeCanvas() {
    canvas.width = canvasWrapper.clientWidth;
    canvas.height = canvasWrapper.clientHeight;
    if (offsetX === 0 && offsetY === 0) {
        offsetX = canvas.width / 2;
        offsetY = canvas.height / 2;
    }
    drawEverything();
}
window.addEventListener('resize', resizeCanvas);

function drawEverything() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawGrid();
    drawGraph();
}

function drawGrid() {
    // Визначаємо крок сітки.
    // Тепер дозволяємо набагато дрібніший крок при віддаленні
    let idealPixelStep = 100;
    let worldStep = idealPixelStep / scale;
    
    let exponent = Math.floor(Math.log10(worldStep));
    let fraction = worldStep / Math.pow(10, exponent);
    
    let niceFraction;
    if (fraction <= 1) niceFraction = 1;
    else if (fraction <= 2) niceFraction = 2;
    else if (fraction <= 5) niceFraction = 5;
    else niceFraction = 10;
    
    let step = niceFraction * Math.pow(10, exponent);

    ctx.font = '11px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    let startX = Math.floor(screenToWorldX(0) / step) * step;
    let endX = Math.ceil(screenToWorldX(canvas.width) / step) * step;

    for (let x = startX; x <= endX; x += step) {
        let sx = worldToScreenX(x);
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, canvas.height);
        ctx.stroke();

        ctx.fillStyle = '#666';
        // Форматування: якщо число дуже велике, показуємо 'k' або 'M'
        let label;
        if (Math.abs(x) >= 1000000) label = (x/1000000).toFixed(1) + 'M';
        else if (Math.abs(x) >= 1000) label = (x/1000).toFixed(1) + 'k';
        else label = Math.abs(x) < 0.0001 ? '0' : x.toFixed(0);
        
        ctx.fillText(label, sx + 3, offsetY + 5);
    }

    let startY = Math.floor(screenToWorldY(canvas.height) / step) * step;
    let endY = Math.ceil(screenToWorldY(0) / step) * step;

    for (let y = startY; y <= endY; y += step) {
        let sy = worldToScreenY(y);
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(canvas.width, sy);
        ctx.stroke();

        if (Math.abs(y) > step * 0.1) {
            ctx.fillStyle = '#666';
            let label;
            if (Math.abs(y) >= 1000000) label = (y/1000000).toFixed(1) + 'M';
            else if (Math.abs(y) >= 1000) label = (y/1000).toFixed(1) + 'k';
            else label = y.toFixed(0);
            
            ctx.fillText(label, offsetX + 5, sy - 15);
        }
    }

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    let axisY = worldToScreenY(0);
    ctx.beginPath();
    ctx.moveTo(0, axisY);
    ctx.lineTo(canvas.width, axisY);
    ctx.stroke();

    let axisX = worldToScreenX(0);
    ctx.beginPath();
    ctx.moveTo(axisX, 0);
    ctx.lineTo(axisX, canvas.height);
    ctx.stroke();
}

function drawGraph() {
    let formula = functionInput.value.trim();
    if (!formula) return;

    let xMin = parseFloat(xMinInput.value) || -10;
    let xMax = parseFloat(xMaxInput.value) || 10;

    ctx.strokeStyle = '#e74c3c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    let firstPoint = true;
    // Збільшуємо кількість точок для гладкості при сильному зумі
    let step = (xMax - xMin) / (canvas.width * 2); 

    for (let x = xMin; x <= xMax; x += step) {
        try {
            let expression = formula.toLowerCase().replace(/x/g, `(${x})`);
            let y = eval(expression);

            if (isFinite(y)) {
                let sx = worldToScreenX(x);
                let sy = worldToScreenY(y);

                if (sy > -50000 && sy < canvas.height + 50000) {
                    if (firstPoint) {
                        ctx.moveTo(sx, sy);
                        firstPoint = false;
                    } else {
                        ctx.lineTo(sx, sy);
                    }
                } else {
                    firstPoint = true;
                }
            } else {
                firstPoint = true;
            }
        } catch (e) {
            firstPoint = true;
        }
    }
    ctx.stroke();
}

// ==========================================
// 4. КЕРУВАННЯ (ЗМІНЕНО ОБМЕЖЕННЯ ЗУМУ)
// ==========================================

canvas.addEventListener('wheel', function(e) {
    e.preventDefault();

    let rect = canvas.getBoundingClientRect();
    let mouseX = e.clientX - rect.left;
    let mouseY = e.clientY - rect.top;

    let worldX = screenToWorldX(mouseX);
    let worldY = screenToWorldY(mouseY);

    let zoomFactor = 1.1;
    if (e.deltaY < 0) {
        scale *= zoomFactor; 
    } else {
        scale /= zoomFactor; 
    }
    
    // ЗМІНА: Зменшено мінімальний масштаб до 0.01 (можна віддаляти дуже далеко)
    // і збільшено максимальний до 100000 (можна наближати дуже близько)
    scale = Math.max(0.01, Math.min(scale, 100000));

    offsetX = mouseX - worldX * scale;
    offsetY = mouseY + worldY * scale;

    drawEverything();
});

canvas.addEventListener('mousedown', function(e) {
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    canvas.style.cursor = 'grabbing';
});

canvas.addEventListener('mousemove', function(e) {
    if (!isDragging) return;
    let dx = e.clientX - lastMouseX;
    let dy = e.clientY - lastMouseY;
    offsetX += dx;
    offsetY += dy;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    drawEverything();
});

canvas.addEventListener('mouseup', function() {
    isDragging = false;
    canvas.style.cursor = 'crosshair';
});

canvas.addEventListener('mouseleave', function() {
    isDragging = false;
    canvas.style.cursor = 'crosshair';
});

// ==========================================
// 5. КНОПКИ
// ==========================================

plotButton.addEventListener('click', function() {
    resetView();
    drawEverything();
});

clearButton.addEventListener('click', function() {
    functionInput.value = '';
    xMinInput.value = '-10';
    xMaxInput.value = '10';
    resetView();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawGrid();
});

resetViewButton.addEventListener('click', function() {
    resetView();
    drawEverything();
});

function resetView() {
    offsetX = canvas.width / 2;
    offsetY = canvas.height / 2;
    let xMin = parseFloat(xMinInput.value) || -10;
    let xMax = parseFloat(xMaxInput.value) || 10;
    let range = xMax - xMin;
    if (range > 0) {
        scale = (canvas.width * 0.85) / range;
    }
}

fullscreenButton.addEventListener('click', function() {
    if (!document.fullscreenElement) {
        canvasWrapper.requestFullscreen().catch(err => {});
    } else {
        document.exitFullscreen();
    }
});

function setExample(func, xMin, xMax) {
    functionInput.value = func;
    xMinInput.value = xMin;
    xMaxInput.value = xMax;
    resetView();
    drawEverything();
}

window.addEventListener('load', function() {
    resizeCanvas();
    functionInput.value = 'x*x';
    drawEverything();
});