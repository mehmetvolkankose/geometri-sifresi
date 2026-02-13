document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elementleri ---
    const startScreen = document.getElementById('start-screen');
    const gameScreen = document.getElementById('game-screen');
    const endScreen = document.getElementById('end-screen');
    const startBtn = document.getElementById('start-btn');
    const restartBtn = document.getElementById('restart-btn');
    const scoreDisplay = document.getElementById('score-display');
    const finalScoreDisplay = document.getElementById('final-score-display');
    const levelDisplay = document.getElementById('level-display');
    const questionText = document.getElementById('question-text');
    const canvas = document.getElementById('geometry-canvas');
    const ctx = canvas.getContext('2d');
    const answerInput = document.getElementById('answer-input');
    const submitBtn = document.getElementById('submit-btn');
    const refreshBtn = document.getElementById('refresh-btn');
    const feedbackMessage = document.getElementById('feedback-message');
    const motivationalText = document.getElementById('motivational-text');

    // Scratchpad Elements
    const drawCanvas = document.getElementById('draw-canvas');
    const drawCtx = drawCanvas ? drawCanvas.getContext('2d') : null;
    const overlayCanvas = document.getElementById('overlay-canvas');
    const overlayCtx = overlayCanvas ? overlayCanvas.getContext('2d') : null;
    const miniCanvas = document.getElementById('mini-canvas'); // Mobil için
    const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    const scratchpadPanel = document.getElementById('scratchpad-panel');
    const resizeHandle = document.getElementById('resize-handle');
    const togglePanelBtn = document.getElementById('toggle-panel-btn');
    const toggleGameBtn = document.getElementById('toggle-game-btn');
    const gamePanel = document.getElementById('game-panel');

    // --- Oyun Durumu ---
    let gameState = {
        score: 0,
        level: 1,
        currentQuestion: null,
        isGameOver: false,
        questionsAnswered: 0
    };

    let currentTopic = 'mix';
    let stopwatchInterval;
    let stopwatchSeconds = 0;
    let isStopwatchRunning = false;
    let isCountdown = false; // Geri sayım modu kontrolü

    const TOTAL_QUESTIONS_PER_LEVEL = 5;
    const MAX_LEVEL = 50;

    let isDrawing = false;
    let isResizing = false; // Tanımlandı
    let brushColor = '#ffffff';
    let brushSize = 3;
    let brushMode = 'normal';
    let points = [];

    // --- Başlatma ---
    if (startBtn) startBtn.addEventListener('click', startGame);
    if (restartBtn) restartBtn.addEventListener('click', resetGame);
    if (submitBtn) submitBtn.addEventListener('click', checkAnswer);
    if (refreshBtn) refreshBtn.addEventListener('click', refreshQuestion);

    answerInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') checkAnswer();
    });

    const closePreviewBtn = document.getElementById('close-preview-btn');
    const togglePreviewBtn = document.getElementById('toggle-preview-btn');

    if (closePreviewBtn) {
        closePreviewBtn.addEventListener('click', () => {
            const draggableQ = document.getElementById('draggable-question');
            if (draggableQ) draggableQ.style.display = 'none';
        });
    }

    if (togglePreviewBtn) {
        togglePreviewBtn.addEventListener('click', () => {
            const draggableQ = document.getElementById('draggable-question');
            if (draggableQ) {
                draggableQ.style.display = (draggableQ.style.display === 'none') ? 'block' : 'none';
            }
        });
    }

    if (toggleGameBtn) {
        toggleGameBtn.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                // Mobilde exclusive: Oyun açılırsa hesaplama kapansın
                gamePanel.classList.toggle('collapsed');
                if (!gamePanel.classList.contains('collapsed')) {
                    scratchpadPanel.classList.add('collapsed');
                    scratchpadPanel.classList.remove('open-mobile');
                }
            } else {
                gamePanel.classList.toggle('collapsed');
            }
            setTimeout(resizeDrawCanvas, 300);
        });
    }

    if (togglePanelBtn) {
        togglePanelBtn.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                // Mobilde exclusive: Hesaplama açılırsa oyun kapansın
                if (scratchpadPanel.classList.contains('open-mobile')) {
                    scratchpadPanel.classList.remove('open-mobile');
                    scratchpadPanel.classList.add('collapsed');
                } else {
                    scratchpadPanel.classList.add('open-mobile');
                    scratchpadPanel.classList.remove('collapsed');
                    gamePanel.classList.add('collapsed');
                }
            } else {
                scratchpadPanel.classList.toggle('collapsed');
                if (scratchpadPanel.classList.contains('collapsed')) {
                    resizeHandle.classList.add('collapsed');
                } else {
                    resizeHandle.classList.remove('collapsed');
                    // Eğer kapalıyken açılıyorsa ve width 0 kaldıysa varsayılan genişlik ver
                    if (scratchpadPanel.style.width === '0px') {
                        scratchpadPanel.style.width = '40%';
                    }
                }
            }
            setTimeout(resizeDrawCanvas, 300);
        });
    }

    window.addEventListener('resize', resizeDrawCanvas);
    resizeDrawCanvas();

    // --- Konsol Hilesi (Cheat) ---
    // Kullanım: konsola puanver(100) yazın.
    window.puanver = function (miktar) {
        if (isNaN(miktar)) return "Lütfen bir sayı girin! Örn: puanver(100)";
        gameState.score += parseInt(miktar);
        updateUI();
        showFeedback(`${miktar} puan eklendi!`, true);
        return "Puan güncellendi: " + gameState.score;
    };

    // --- Fonksiyonlar ---

    function startGame() {
        const startTopicSelect = document.getElementById('topic-select');
        if (startTopicSelect) {
            currentTopic = startTopicSelect.value;
            const ingameSelect = document.getElementById('ingame-topic-select');
            if (ingameSelect) ingameSelect.value = currentTopic;
        }

        gameState.score = 0;
        gameState.level = 1;
        gameState.questionsAnswered = 0;
        gameState.isGameOver = false;

        updateUI();
        switchScreen(gameScreen);
        generateQuestion();
        setTimeout(resizeDrawCanvas, 100);
    }

    function resetGame() {
        switchScreen(startScreen);
    }

    function switchScreen(screen) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        screen.classList.add('active');
    }

    function updateUI() {
        if (scoreDisplay) scoreDisplay.textContent = gameState.score;
        if (levelDisplay) levelDisplay.textContent = `SEVİYE ${gameState.level}`;
    }

    function generateQuestion() {
        answerInput.value = '';
        answerInput.focus();
        feedbackMessage.textContent = '';
        feedbackMessage.className = 'feedback';

        let type = currentTopic;
        if (type === 'mix') {
            const types = ['angles', 'inequality'];
            type = types[Math.floor(Math.random() * types.length)];
        }

        gameState.currentQuestion = createQuestionData(type);

        // Ana ekrana çiz
        drawTriangle(gameState.currentQuestion, ctx, canvas);

        // Mobile çiz
        if (window.innerWidth <= 768 && miniCtx && miniCanvas) {
            drawTriangle(gameState.currentQuestion, miniCtx, miniCanvas, 0.5);
            const mobText = document.getElementById('mobile-question-text');
            if (mobText) mobText.innerHTML = getQuestionHTML(gameState.currentQuestion);
        }

        // Overlay'e çiz
        if (overlayCtx && overlayCanvas) {
            drawTriangle(gameState.currentQuestion, overlayCtx, overlayCanvas, 0.7);
        }

        updateQuestionText(gameState.currentQuestion);
        updateDraggableContent(gameState.currentQuestion);
    }

    function refreshQuestion() {
        if (gameState.score >= 10) {
            gameState.score -= 10;
            updateUI();
            generateQuestion();
            showFeedback("Soru yenilendi! (-10 Puan)", true);
        } else {
            showFeedback("Yeterli puanın yok! (Min 10)", false);
        }
    }

    function createQuestionData(type) {
        let q = { type: type };
        if (type === 'angles') {
            let a = Math.floor(Math.random() * 80) + 20;
            let b = Math.floor(Math.random() * (140 - a)) + 20;
            let c = 180 - a - b;
            let unknowns = ['A', 'B', 'C'];
            let knowns = { 'A': a, 'B': b, 'C': c };
            q.target = unknowns[Math.floor(Math.random() * 3)];
            q.answer = knowns[q.target];
            q.values = knowns;
            q.labels = { 'A': a, 'B': b, 'C': c };
            q.labels[q.target] = 'x';
        } else if (type === 'inequality') {
            let a = Math.floor(Math.random() * 10) + 5;
            let b = Math.floor(Math.random() * 10) + 5;
            if (a === b) b++;
            let minBound = Math.abs(a - b);
            let maxBound = a + b;
            let questionMode = Math.random() > 0.5 ? 'max' : 'min';
            q.values = { 'a': a, 'b': b, 'min': minBound, 'max': maxBound, 'mode': questionMode };
            q.labels = { 'sideA': a, 'sideB': b, 'sideC': 'x' };
            if (questionMode === 'max') {
                q.questionTextDetail = "x'in alabileceği <strong>en büyük</strong> tamsayı değeri kaçtır?";
                q.answer = maxBound - 1;
            } else {
                q.questionTextDetail = "x'in alabileceği <strong>en küçük</strong> tamsayı değeri kaçtır?";
                q.answer = minBound + 1;
            }
        }
        return q;
    }

    function updateQuestionText(q) {
        questionText.innerHTML = getQuestionHTML(q);
        const mobileText = document.getElementById('mobile-question-text');
        if (mobileText) mobileText.innerHTML = questionText.innerHTML;
    }

    function getQuestionHTML(q) {
        if (q.type === 'inequality') return q.questionTextDetail;
        if (q.type === 'angles') return "Verilmeyen <strong>x</strong> açısı kaç derecedir?";
        return "Verilmeyen <strong>x</strong> kenar uzunluğu nedir?";
    }

    function drawTriangle(q, context, cnv, scale = 1) {
        if (!context || !cnv || cnv.width === 0 || cnv.height === 0) return;
        context.clearRect(0, 0, cnv.width, cnv.height);

        context.strokeStyle = '#00f5d4';
        context.lineWidth = 4 * scale;
        context.lineJoin = 'round';
        context.fillStyle = '#ffffff';
        context.font = `bold ${Math.max(14, 18 * scale)}px Outfit`;
        context.textAlign = 'center';

        const w = cnv.width;
        const h = cnv.height;

        // Dinamik padding: ekranın en küçük boyutuna göre bir pay bırak
        const basePad = Math.min(w, h) * 0.1;

        let Ax, Ay, Bx, By, Cx, Cy;

        // --- 1. Ham Geometriyi Hesapla (Relative) ---
        if (q.type === 'angles') {
            let angleB = q.values.B;
            let angleC = q.values.C;
            let angleA = 180 - angleB - angleC;

            let radA = angleA * Math.PI / 180;
            let radB = angleB * Math.PI / 180;
            let radC = angleC * Math.PI / 180;

            let sA = 100;
            let sB = sA * Math.sin(radB) / Math.sin(radA);
            let sC = sA * Math.sin(radC) / Math.sin(radA);

            Bx = 0; By = 0;
            Cx = sA; Cy = 0;
            Ax = sC * Math.cos(radB);
            Ay = -sC * Math.sin(radB);
        } else {
            let a = q.values.a || 10;
            let b = q.values.b || 10;
            let angleIncluded = 60;
            let rad = angleIncluded * Math.PI / 180;

            Bx = 0; By = 0;
            Cx = a * 10; Cy = 0;
            Ax = b * 10 * Math.cos(rad);
            Ay = -b * 10 * Math.sin(rad);
        }

        // --- 2. Yazı Etiketleri İçin Pay Hesapla ---
        // Yazıların üçgenin dışına ne kadar taşabileceğini tahmin et
        const labelMargin = 35 * scale;

        const triMinX = Math.min(Ax, Bx, Cx);
        const triMaxX = Math.max(Ax, Bx, Cx);
        const triMinY = Math.min(Ay, By, Cy);
        const triMaxY = Math.max(Ay, By, Cy);

        // Toplam kaplanan alan (Üçgen + Etiketler)
        const fullMinX = triMinX - labelMargin;
        const fullMaxX = triMaxX + labelMargin;
        const fullMinY = triMinY - labelMargin;
        const fullMaxY = triMaxY + labelMargin;

        const totalW = fullMaxX - fullMinX;
        const totalH = fullMaxY - fullMinY;

        // --- 3. Ölçeklendirme (Fit-to-Canvas) ---
        const drawScale = Math.min((w - basePad * 2) / totalW, (h - basePad * 2) / totalH);

        // Merkeze taşıma ofsetleri
        const offsetX = (w - totalW * drawScale) / 2 - fullMinX * drawScale;
        const offsetY = (h - totalH * drawScale) / 2 - fullMinY * drawScale;

        Ax = Ax * drawScale + offsetX; Ay = Ay * drawScale + offsetY;
        Bx = Bx * drawScale + offsetX; By = By * drawScale + offsetY;
        Cx = Cx * drawScale + offsetX; Cy = Cy * drawScale + offsetY;

        // --- 4. Çizim ---
        context.beginPath();
        context.moveTo(Ax, Ay);
        context.lineTo(Bx, By);
        context.lineTo(Cx, Cy);
        context.closePath();
        context.stroke();

        // --- 5. Etiketleri Yerleştir ---
        const textOff = 20 * scale; // Daha yakın etiketler
        if (q.type === 'inequality') {
            drawTextBg(context, (Ax + Cx) / 2, (Ay + Cy) / 2 - 8, q.labels.sideB);
            drawTextBg(context, (Ax + Bx) / 2 - 12, (Ay + By) / 2 - 8, q.labels.sideC);
            drawTextBg(context, (Bx + Cx) / 2, By + textOff, q.labels.sideA);
        } else {
            drawTextBg(context, Ax, Ay - textOff, q.labels.A + (q.labels.A === 'x' ? '' : '°'));
            drawTextBg(context, Bx - 12, By + textOff, q.labels.B + (q.labels.B === 'x' ? '' : '°'));
            drawTextBg(context, Cx + 12, Cy + textOff, q.labels.C + (q.labels.C === 'x' ? '' : '°'));
        }
    }

    function drawTextBg(ctx, x, y, text) {
        if (!ctx) return;
        let metrics = ctx.measureText(text);
        let width = metrics.width + 10;
        let height = parseInt(ctx.font) * 1.2;
        ctx.fillStyle = "rgba(15, 12, 41, 0.8)";
        ctx.fillRect(x - width / 2, y - height / 2, width, height);
        ctx.fillStyle = "#fff";
        ctx.fillText(text, x, y + height / 4);
    }

    function checkAnswer() {
        if (!gameState.currentQuestion) return;
        let userVal = parseInt(answerInput.value);
        if (isNaN(userVal)) {
            showFeedback("Lütfen bir sayı girin!", false);
            return;
        }

        if (userVal === gameState.currentQuestion.answer) {
            gameState.score += 10;
            showFeedback("DOĞRU! Harikasın!", true);
            nextTurn();
        } else {
            showFeedback(`Yanlış! Cevap ${gameState.currentQuestion.answer} olmalıydı.`, false);
            setTimeout(nextTurn, 2000);
        }
        updateUI();
    }

    function showFeedback(msg, isCorrect) {
        feedbackMessage.textContent = msg;
        feedbackMessage.className = 'feedback ' + (isCorrect ? 'correct' : 'wrong');
        if (isCorrect) createConfetti();
    }

    function nextTurn() {
        gameState.questionsAnswered++;
        if (gameState.questionsAnswered % TOTAL_QUESTIONS_PER_LEVEL === 0) {
            if (gameState.level < MAX_LEVEL) gameState.level++;
            else { gameOver(); return; }
        }
        setTimeout(generateQuestion, 1500);
    }

    function gameOver() {
        gameState.isGameOver = true;
        finalScoreDisplay.textContent = gameState.score;
        motivationalText.textContent = gameState.score >= 80 ? "Mükemmel iş!" : "Güzel deneme!";
        switchScreen(endScreen);
    }

    function createConfetti() {
        for (let i = 0; i < 30; i++) {
            let conf = document.createElement('div');
            conf.style.cssText = `position:absolute;width:10px;height:10px;z-index:100;top:-10px;left:${Math.random() * 100}%;background:${['#ff0', '#f0f', '#0ff', '#0f0'][Math.floor(Math.random() * 4)]}`;
            document.body.appendChild(conf);
            let dur = Math.random() * 2 + 1;
            conf.style.transition = `top ${dur}s linear, transform ${dur}s ease-in`;
            setTimeout(() => {
                conf.style.top = '100vh';
                conf.style.transform = `rotate(${Math.random() * 360}deg)`;
            }, 10);
            setTimeout(() => conf.remove(), dur * 1000);
        }
    }

    // --- Scratchpad Functions ---
    if (drawCanvas) {
        drawCanvas.addEventListener('mousedown', startDrawing);
        drawCanvas.addEventListener('mousemove', draw);
        drawCanvas.addEventListener('mouseup', stopDrawing);
        drawCanvas.addEventListener('mouseout', stopDrawing);

        // Mobile Touch Support
        drawCanvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            startDrawing(e);
        }, { passive: false });
        drawCanvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            draw(e);
        }, { passive: false });
        drawCanvas.addEventListener('touchend', stopDrawing);
    }

    function startDrawing(e) {
        isDrawing = true;
        points = [];
        const rect = drawCanvas.getBoundingClientRect();
        const x = (e.clientX || e.touches[0].clientX) - rect.left;
        const y = (e.clientY || e.touches[0].clientY) - rect.top;
        points.push({ x, y });
    }

    function draw(e) {
        if (!isDrawing) return;
        const rect = drawCanvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : null);
        const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : null);

        if (clientX === null || clientY === null) return;

        points.push({ x: clientX - rect.left, y: clientY - rect.top });
        drawSmoothedPath();
    }

    function stopDrawing() {
        isDrawing = false;
        points = [];
    }

    function drawSmoothedPath() {
        if (!drawCtx || points.length < 2) return;
        drawCtx.lineWidth = brushSize;
        drawCtx.lineCap = 'round';
        drawCtx.lineJoin = 'round';

        if (brushMode === 'eraser') {
            drawCtx.globalCompositeOperation = 'destination-out';
            drawCtx.shadowBlur = 0;
        } else {
            drawCtx.globalCompositeOperation = 'source-over';
            drawCtx.strokeStyle = brushColor;
            drawCtx.shadowBlur = brushMode === 'neon' ? brushSize * 2 : 0;
            drawCtx.shadowColor = brushColor;
        }

        drawCtx.beginPath();
        drawCtx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length - 2; i++) {
            const xc = (points[i].x + points[i + 1].x) / 2;
            const yc = (points[i].y + points[i + 1].y) / 2;
            drawCtx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
        }
        if (points.length > 2) {
            drawCtx.quadraticCurveTo(points[points.length - 2].x, points[points.length - 2].y, points[points.length - 1].x, points[points.length - 1].y);
        }
        drawCtx.stroke();
    }

    // Tools
    document.querySelectorAll('.color-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            brushColor = e.target.getAttribute('data-color');
            if (brushMode === 'eraser') setBrushMode('normal');
        });
    });

    document.getElementById('tool-normal')?.addEventListener('click', () => setBrushMode('normal'));
    document.getElementById('tool-neon')?.addEventListener('click', () => setBrushMode('neon'));
    document.getElementById('tool-eraser')?.addEventListener('click', () => setBrushMode('eraser'));
    document.getElementById('tool-clear')?.addEventListener('click', () => drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height));

    const sizeSlider = document.getElementById('brush-size');
    if (sizeSlider) sizeSlider.addEventListener('input', (e) => brushSize = parseInt(e.target.value));

    function setBrushMode(mode) {
        brushMode = mode;
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('tool-' + mode)?.classList.add('active');
    }

    // Panel Control eski buton silindi (yukarı taşındı)


    if (resizeHandle) {
        // Desktop Mousedown
        resizeHandle.addEventListener('mousedown', (e) => {
            if (e.target.closest('.toggle-btn')) return;
            isResizing = true;
            document.body.style.cursor = window.innerWidth <= 768 ? 'row-resize' : 'col-resize';
        });

        // Mobile Touchstart
        resizeHandle.addEventListener('touchstart', (e) => {
            isResizing = true;
            document.body.style.overflow = 'hidden';
            e.stopPropagation();
        }, { passive: false });
    }

    const handleResizeMove = (clientX, clientY) => {
        if (!isResizing) return;

        if (window.innerWidth <= 768) {
            // MOBİL: Dikey (Yükseklik) Boyutlandırma
            // gamePanel'in flex-basis'ini ayarlarız
            const containerRect = document.getElementById('main-layout').getBoundingClientRect();
            let newHeight = clientY - containerRect.top;

            // Sınırlar: Min 200px, Max Ekranın %80'i
            if (newHeight < 200) newHeight = 200;
            if (newHeight > window.innerHeight * 0.8) newHeight = window.innerHeight * 0.8;

            gamePanel.style.flex = `0 0 ${newHeight}px`;
        } else {
            // MASAÜSTÜ: Yatay (Genişlik) Boyutlandırma
            let newWidth = document.body.clientWidth - clientX;
            if (newWidth < 0) newWidth = 0;
            if (document.body.clientWidth - newWidth < 300) newWidth = document.body.clientWidth - 300;

            scratchpadPanel.style.width = `${newWidth}px`;
            newWidth < 50 ? resizeHandle.classList.add('collapsed') : resizeHandle.classList.remove('collapsed');
        }

        resizeDrawCanvas();
    };

    document.addEventListener('mousemove', (e) => handleResizeMove(e.clientX, e.clientY));
    document.addEventListener('touchmove', (e) => {
        if (isResizing) {
            handleResizeMove(e.touches[0].clientX, e.touches[0].clientY);
            e.preventDefault();
        }
    }, { passive: false });

    const stopResizing = () => {
        isResizing = false;
        isMobileResizing = false;
        document.body.style.cursor = 'default';
        document.body.style.overflow = '';
        scratchpadPanel.style.transition = '';
    };

    document.addEventListener('mouseup', stopResizing);
    document.addEventListener('touchend', stopResizing);

    function resizeDrawCanvas() {
        let changed = false;

        const updateSize = (cnv) => {
            if (!cnv || !cnv.parentElement) return false;
            const newW = cnv.parentElement.clientWidth;
            const newH = cnv.parentElement.clientHeight;
            if (cnv.width !== newW || cnv.height !== newH) {
                cnv.width = newW;
                cnv.height = newH;
                return true;
            }
            return false;
        };

        // Tüm canvasları kontrol et ve sadece değişen varsa true dön
        if (updateSize(drawCanvas)) changed = true;
        if (updateSize(canvas)) changed = true;
        if (updateSize(overlayCanvas)) changed = true;
        if (updateSize(miniCanvas)) changed = true;

        // Her durumda çizimi yap (veya sadece değişimde, ama güvenli olması için her zaman çiziyoruz)
        if (gameState.currentQuestion) {
            if (ctx && canvas) drawTriangle(gameState.currentQuestion, ctx, canvas);
            if (overlayCtx && overlayCanvas) drawTriangle(gameState.currentQuestion, overlayCtx, overlayCanvas, 0.7);
            if (miniCtx && miniCanvas) drawTriangle(gameState.currentQuestion, miniCtx, miniCanvas, 0.5);
        }
    }

    // Stopwatch logic
    if (document.getElementById('stopwatch-start')) {
        document.getElementById('stopwatch-start').addEventListener('click', () => {
            if (isStopwatchRunning) {
                clearInterval(stopwatchInterval);
                isStopwatchRunning = false;
                document.getElementById('stopwatch-start').textContent = '▶';
            } else {
                if (stopwatchSeconds > 0) isCountdown = true;
                else isCountdown = false;

                stopwatchInterval = setInterval(() => {
                    if (isCountdown) {
                        if (stopwatchSeconds > 0) stopwatchSeconds--;
                        else {
                            clearInterval(stopwatchInterval);
                            isStopwatchRunning = false;
                            document.getElementById('stopwatch-start').textContent = '▶';
                            showFeedback("Süre doldu!", false);
                        }
                    } else {
                        stopwatchSeconds++;
                    }

                    const mins = Math.floor(stopwatchSeconds / 60).toString().padStart(2, '0');
                    const secs = (stopwatchSeconds % 60).toString().padStart(2, '0');
                    document.getElementById('stopwatch-display').textContent = `${mins}:${secs}`;
                }, 1000);
                isStopwatchRunning = true;
                document.getElementById('stopwatch-start').textContent = '⏸';
            }
        });
    }

    // Sayaç tıklanınca süre belirleme
    document.getElementById('stopwatch-display')?.addEventListener('click', () => {
        const val = prompt("Başlangıç süresini girin (Saniye):", stopwatchSeconds);
        if (val !== null) {
            stopwatchSeconds = parseInt(val) || 0;
            const mins = Math.floor(stopwatchSeconds / 60).toString().padStart(2, '0');
            const secs = (stopwatchSeconds % 60).toString().padStart(2, '0');
            document.getElementById('stopwatch-display').textContent = `${mins}:${secs}`;
        }
    });

    document.getElementById('stopwatch-reset')?.addEventListener('click', () => {
        clearInterval(stopwatchInterval);
        isStopwatchRunning = false;
        stopwatchSeconds = 0;
        isCountdown = false;
        document.getElementById('stopwatch-display').textContent = "00:00";
        document.getElementById('stopwatch-start').textContent = '▶';
    });

    function updateDraggableContent(q) {
        const div = document.getElementById('draggable-text');
        if (!div) return;
        if (q.type === 'angles') {
            div.innerHTML = `<div>A: ${q.labels.A === 'x' ? 'x' : q.labels.A + '°'}</div><div>B: ${q.labels.B === 'x' ? 'x' : q.labels.B + '°'}</div><div>C: ${q.labels.C === 'x' ? 'x' : q.labels.C + '°'}</div>`;
        } else {
            div.innerHTML = `<div>a: ${q.labels.sideA}</div><div>b: ${q.labels.sideB}</div><div>c: ${q.labels.sideC}</div>`;
        }
    }
});
