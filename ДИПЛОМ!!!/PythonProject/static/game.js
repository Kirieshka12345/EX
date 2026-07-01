class ChordGame {
    constructor() {
        /** Конструктор класса игры */

        // Состояние игры
        this.gameState = {
            isPlaying: false,          // Флаг активности игры
            currentChord: null,        // Текущий аккорд для игры
            sequence: [],              // Последовательность аккордов
            progress: '0/0',           // Прогресс в формате "текущий/всего"
            startTime: null,           // Время начала игры (timestamp)
            timerInterval: null,       // ID интервала таймера
            recognitionInterval: null, // ID интервала распознавания
            mode: 'beginner',          // Уровень сложности
            totalChords: 0,            // Всего доступно аккордов
            sequenceLength: 0          // Длина последовательности
        };

        // Настройки распознавания
        this.recognition_interval = 800;  // Интервал проверки аккордов (мс)
        this.fast_mode = true;             // Флаг быстрого режима
        this.last_recognition_time = 0;    // Время последнего распознавания
        this.min_interval = 500;           // Минимальный интервал между проверками
        this.animationFrameId = null;      // ID анимационного фрейма

        // Счетчики для фильтрации ложных срабатываний
        this.consecutive_silence_count = 0; // Счетчик последовательных тихих кадров
        this.max_silence_count = 2;         // Максимум тихих кадров перед пропуском

        // Звуковые эффекты для игры
        this.sounds = {
            success: new Audio('/static/sounds/success.mp3'),       // Звук успешного распознавания
            levelComplete: new Audio('/static/sounds/level_complete.mp3') // Звук завершения уровня
        };

        // Словарь для звуков аккордов
        this.chordSounds = {};           // Звуки аккордов (будут загружены позже)
        this.isSoundEnabled = true;      // Флаг включения звука (всегда включен)

        // Настройка звуков
        this.setupSounds();               // Настройка звуковых эффектов
        this.initializeChordSounds();      // Инициализация звуков аккордов

        // Инициализация
        this.initializeGameElements();     // Поиск DOM элементов
        this.attachEventListeners();       // Привязка обработчиков

        console.log('🎮 Игровой модуль инициализирован (со звуком аккордов)');
    }

    setupSounds() {
        /** Настройка звуковых эффектов игры */

        // Предзагрузка звуковых эффектов
        Object.values(this.sounds).forEach(sound => {
            sound.preload = 'auto';      // Автоматическая предзагрузка
            sound.volume = 0.7;          // Уровень громкости 70%

            // Обработка ошибок загрузки звуков
            sound.onerror = () => {
                console.warn(`Не удалось загрузить звук: ${sound.src}`);
            };
        });
    }

    initializeChordSounds() {
        /** Инициализация и предзагрузка звуков аккордов */

        // Список основных аккордов для предзагрузки
        const commonChords = [
            'C', 'G', 'D', 'Am', 'Em', 'F', 'A', 'E', 'Bm', 'B',
            'C7', 'G7', 'D7', 'A7', 'E7',
            'Fs', // F# переименован в Fs для избежания проблем с символами
            'Cm', 'Dm', 'Fm', 'Gm'
        ];

        // Предзагрузка звуков аккордов
        commonChords.forEach(chord => {
            // Создаем новый Audio объект для каждого аккорда
            this.chordSounds[chord] = new Audio(`/static/sounds/chords/${chord}.mp3`);
            this.chordSounds[chord].preload = 'auto';    // Автоматическая предзагрузка
            this.chordSounds[chord].volume = 0.7;        // Уровень громкости 70%

            // Обработка ошибок загрузки
            this.chordSounds[chord].onerror = () => {
                console.warn(`Не удалось загрузить звук для аккорда: ${chord}`);
            };
        });

        // Создаем алиасы для аккордов с разными названиями
        this.chordSounds['F#'] = this.chordSounds['Fs'];         // Альтернативное название F#
        this.chordSounds['Fsharp'] = this.chordSounds['Fs'];     // Альтернативное название Fsharp
    }

    async playSound(soundName) {
        /**
         * Воспроизведение звуковых эффектов
         * @param {string} soundName - имя звука ('success' или 'levelComplete')
         */
        if (!this.isSoundEnabled) return; // Если звук выключен - пропускаем

        try {
            const sound = this.sounds[soundName]; // Получаем звук по имени
            if (sound) {
                sound.currentTime = 0;    // Сбрасываем на начало
                await sound.play();       // Воспроизводим (await для обработки промиса)
                console.log(`🔊 Воспроизведен звук: ${soundName}`);
            } else {
                console.warn(`Звук ${soundName} не найден`);
            }
        } catch (error) {
            console.warn('Не удалось воспроизвести звук:', error);
        }
    }

    async playChordSound(chordName) {
        /**
         * Воспроизведение звука аккорда
         * @param {string} chordName - название аккорда
         */
        if (!this.isSoundEnabled) return; // Если звук выключен - пропускаем

        try {
            // Нормализуем имя аккорда для поиска в словаре
            const normalizedName = this.normalizeChordName(chordName);
            const sound = this.chordSounds[normalizedName]; // Получаем звук аккорда

            if (sound) {
                sound.currentTime = 0;    // Сбрасываем на начало если уже играет
                await sound.play();       // Воспроизводим
                console.log(`🔊 Воспроизведен звук аккорда: ${chordName}`);
            } else {
                console.warn(`Звук для аккорда ${chordName} не найден. Пробуем fallback...`);
                this.playChordSoundFallback(); // Пробуем альтернативный метод
            }
        } catch (error) {
            console.warn('Не удалось воспроизвести звук аккорда:', error);
            this.playChordSoundFallback(); // Пробуем альтернативный метод
        }
    }

    normalizeChordName(chordName) {
        /**
         * Приводит имя аккорда к стандартному формату для поиска в словаре
         * @param {string} chordName - исходное имя аккорда
         * @returns {string} - нормализованное имя
         */
        if (chordName === 'F#' || chordName === 'Fsharp') {
            return 'Fs'; // Преобразуем F# и Fsharp в Fs
        }
        return chordName; // Возвращаем исходное имя
    }

    playChordSoundFallback() {
        /**
         * Fallback через Web Audio API для отсутствующих звуков
         * Создает простой синусоидальный тон
         */
        if (!window.AudioContext) return; // Проверяем поддержку Web Audio API

        try {
            // Создаем аудио контекст (поддержка префиксов для Safari)
            const context = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = context.createOscillator(); // Создаем осциллятор (генератор звука)
            const gainNode = context.createGain();        // Создаем узел громкости (усилитель)

            // Подключаем узлы
            oscillator.connect(gainNode);     // Подключаем осциллятор к усилителю
            gainNode.connect(context.destination); // Подключаем усилитель к выходу (колонкам)

            // Настройка звука
            oscillator.frequency.value = 330; // Частота 330 Hz (нота E4)
            oscillator.type = 'sine';         // Тип волны - синусоида (мягкий звук)

            // Настройка огибающей громкости (чтобы звук не щелкал)
            gainNode.gain.setValueAtTime(0.3, context.currentTime); // Начальная громкость
            gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 1.0); // Плавное затухание

            // Запуск и остановка
            oscillator.start(context.currentTime); // Запуск воспроизведения
            oscillator.stop(context.currentTime + 1.0); // Остановка через 1 секунду
        } catch (error) {
            console.warn('Не удалось воспроизвести fallback звук:', error);
        }
    }

    initializeGameElements() {
        /** Поиск DOM элементов игры */
        this.gameTimer = document.getElementById('gameTimer');           // Элемент таймера
        this.currentChordDisplay = document.getElementById('currentChord'); // Текущий аккорд
        this.progressDisplay = document.getElementById('gameProgress');   // Прогресс
        this.startGameBtn = document.getElementById('startGameBtn');     // Кнопка старта
        this.stopGameBtn = document.getElementById('stopGameBtn');       // Кнопка остановки
        this.modeSelect = document.getElementById('gameMode');           // Выбор уровня
        this.chordSequence = document.getElementById('chordSequence');   // Последовательность
        this.gameResult = document.getElementById('gameResult');         // Контейнер результатов
        this.gameNotification = document.getElementById('gameNotification'); // Уведомления
    }

    attachEventListeners() {
        /** Привязка обработчиков событий */

        // Обработчик кнопки начала игры
        if (this.startGameBtn) {
            this.startGameBtn.addEventListener('click', () => this.startGame());
        }

        // Обработчик кнопки остановки игры
        if (this.stopGameBtn) {
            this.stopGameBtn.addEventListener('click', () => this.stopGame());
        }

        // Обновляем описание при изменении режима
        if (this.modeSelect) {
            this.modeSelect.addEventListener('change', () => this.updateModeDescription());
        }

        // Инициализируем описание при загрузке
        this.updateModeDescription();
    }

    updateModeDescription() {
        /** Обновляет описание выбранного уровня сложности */
        const mode = this.modeSelect ? this.modeSelect.value : 'beginner';
        const descriptions = {
            'beginner': '5 простых аккордов',
            'intermediate': '6 аккордов включая септаккорды',
            'advanced': '7 сложных баррэ аккордов',
            'pro': '7 аккордов - все типы'
        };

        if (this.modeSelect) {
            const selectedOption = this.modeSelect.options[this.modeSelect.selectedIndex];
            console.log(`🎮 Выбран режим: ${selectedOption.text} - ${descriptions[mode]}`);
        }
    }

    showVisualFeedback(type) {
        /**
         * Визуальная обратная связь при успешном распознавании
         * @param {string} type - тип обратной связи ('success')
         */
        const currentChordElement = this.currentChordDisplay;
        if (!currentChordElement) return;

        if (type === 'success') {
            // Анимация успеха - зеленый цвет и увеличение
            currentChordElement.style.color = '#00ff88';
            currentChordElement.style.transform = 'scale(1.2)';
            currentChordElement.style.textShadow = '0 0 20px rgba(0, 255, 136, 0.7)';

            // Возврат к исходному состоянию через 500 мс
            setTimeout(() => {
                currentChordElement.style.color = 'white';
                currentChordElement.style.transform = 'scale(1)';
                currentChordElement.style.textShadow = '0 2px 10px rgba(255, 255, 255, 0.3)';
            }, 500);
        }
    }

    async startGame() {
        /** Запуск игры - отправляет запрос на сервер */
        try {
            const mode = this.modeSelect ? this.modeSelect.value : 'beginner';

            // Специальное оформление для продвинутого уровня
            if (mode === 'pro' && this.startGameBtn) {
                this.startGameBtn.textContent = '🚀 Запуск продвинутого уровня';
                this.startGameBtn.style.background = 'linear-gradient(135deg, #ff00ff, #9900cc)';
            } else if (this.startGameBtn) {
                this.startGameBtn.textContent = '🎮 Начать игру';
                this.startGameBtn.style.background = '#00ff88';
            }

            // Отправка запроса на сервер для начала игры
            const response = await fetch('/api/game/start', {
                method: 'POST',  // POST запрос
                headers: {
                    'Content-Type': 'application/json'  // Отправляем JSON
                },
                body: JSON.stringify({ mode: mode })  // Преобразуем данные в JSON
            });

            if (response.ok) {
                const data = await response.json();  // Парсим ответ

                if (data.status === 'started') {
                    // Обновление состояния игры
                    this.gameState = {
                        isPlaying: true,
                        currentChord: data.first_chord,      // Первый аккорд
                        sequence: data.sequence,              // Вся последовательность
                        progress: `1/${data.sequence.length}`, // Прогресс
                        startTime: Date.now(),                 // Время старта
                        timerInterval: null,
                        recognitionInterval: null,
                        mode: mode,
                        totalChords: data.total_chords || 0,
                        sequenceLength: data.sequence_length || data.sequence.length
                    };

                    // Сброс счетчиков тишины
                    this.consecutive_silence_count = 0;

                    // Обновление интерфейса
                    this.updateGameUI();
                    this.startGameTimer();           // Запускаем таймер
                    this.startChordRecognition();     // Запускаем распознавание
                    this.showGameButtons();           // Показываем кнопки

                    // Озвучка первого аккорда (с задержкой)
                    setTimeout(() => {
                        this.playChordSound(data.first_chord);
                    }, 500);

                    console.log(`🎸 Игра началась! Первый аккорд: ${data.first_chord}`);
                    if (data.total_chords) {
                        console.log(`📊 Доступно ${data.total_chords} аккордов для этого уровня`);
                    }

                    console.log(`🎮 Игра начата на уровне '${mode}' с аккордами из БД:`, data);

                } else {
                    throw new Error(data.message || 'Ошибка запуска игры');
                }
            } else {
                throw new Error('Ошибка запуска игры');
            }
        } catch (error) {
            console.error('❌ Ошибка запуска игры:', error);
        }
    }

    async stopGame() {
        /** Остановка игры */
        try {
            // Отправка запроса на остановку игры
            const response = await fetch('/api/game/stop', {
                method: 'POST'
            });

            // Обновление состояния
            this.gameState.isPlaying = false;
            this.stopGameTimer();           // Останавливаем таймер
            this.stopChordRecognition();     // Останавливаем распознавание
            this.showGameButtons();          // Обновляем видимость кнопок

            // Сброс стиля кнопки
            if (this.startGameBtn) {
                this.startGameBtn.textContent = '🎮 Начать игру';
                this.startGameBtn.style.background = '#00ff88';
            }

            console.log('🛑 Игра остановлена');

        } catch (error) {
            console.error('❌ Ошибка остановки игры:', error);
        }
    }

    startGameTimer() {
        /** Запуск таймера игры (обновление каждую секунду) */
        this.gameState.timerInterval = setInterval(() => {
            if (this.gameState.isPlaying && this.gameState.startTime) {
                // Вычисляем прошедшее время в секундах
                const elapsed = Math.floor((Date.now() - this.gameState.startTime) / 1000);
                // Форматируем в MM:SS
                const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
                const seconds = (elapsed % 60).toString().padStart(2, '0');

                if (this.gameTimer) {
                    this.gameTimer.textContent = `${minutes}:${seconds}`;
                }
            }
        }, 1000); // Интервал 1 секунда
    }

    stopGameTimer() {
        /** Остановка таймера */
        if (this.gameState.timerInterval) {
            clearInterval(this.gameState.timerInterval);
            this.gameState.timerInterval = null;
        }
    }

    startChordRecognition() {
        /** Запуск цикла распознавания аккордов с использованием requestAnimationFrame */
        const checkChord = async () => {
            if (this.gameState.isPlaying) {
                const currentTime = Date.now();
                // Проверяем, не слишком ли часто вызываем
                if (currentTime - this.last_recognition_time >= this.min_interval) {
                    await this.checkCurrentChord();  // Проверяем аккорд
                    this.last_recognition_time = currentTime;
                }
                // Планируем следующий кадр
                this.animationFrameId = requestAnimationFrame(checkChord);
            }
        };
        this.animationFrameId = requestAnimationFrame(checkChord);
    }

    stopChordRecognition() {
        /** Остановка распознавания */
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
    }

    async checkCurrentChord() {
        /**
         * Проверка текущего аккорда (основной метод распознавания)
         * Использует данные из тюнера или запрос к серверу
         */
        try {
            // Приоритет 1: данные из тюнера (самый быстрый способ)
            if (window.tunerUI && window.tunerUI.currentNote &&
                window.tunerUI.currentNote !== '--' &&
                this.isValidGameChord(window.tunerUI.currentNote)) {

                // Сбрасываем счетчик тишины при обнаружении ноты
                this.consecutive_silence_count = 0;
                await this.submitChord(window.tunerUI.currentNote);
                return;
            } else if (window.tunerUI && window.tunerUI.currentNote === '--') {
                // Увеличиваем счетчик тишины
                this.consecutive_silence_count++;
            }

            // Если слишком много тишины подряд, пропускаем проверку
            if (this.consecutive_silence_count >= this.max_silence_count) {
                return;
            }

            // Приоритет 2: быстрая проверка через сервер
            await this.checkChordFromServer();

        } catch (error) {
            console.error('❌ Ошибка проверки аккорда:', error);
        }
    }

    async checkChordFromServer() {
        /** Проверка аккорда через запрос к серверу */
        try {
            // Запрос к серверу для проверки аккорда
            const response = await fetch('/api/game/check_chord', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    timestamp: Date.now(),
                    check_silence: true
                })
            });

            if (response.ok) {
                const result = await response.json();

                // Если аккорд не распознан (тишина), увеличиваем счетчик
                if (!result.correct && !result.detected) {
                    this.consecutive_silence_count++;
                } else {
                    // Сбрасываем счетчик при обнаружении звука
                    this.consecutive_silence_count = 0;
                }

                this.handleGameResult(result);  // Обрабатываем результат
            }
        } catch (error) {
            console.error('❌ Ошибка проверки аккорда на сервере:', error);
        }
    }

    isValidGameChord(chord) {
        /**
         * Проверка, является ли аккорд частью текущей последовательности
         * @param {string} chord - название аккорда
         * @returns {boolean} - true если аккорд в последовательности
         */
        return this.gameState.sequence.includes(chord);
    }

    async submitChord(detectedChord) {
        /**
         * Отправка распознанного аккорда на сервер
         * @param {string} detectedChord - распознанный аккорд
         */
        try {
            const response = await fetch('/api/game/check_chord', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chord: detectedChord,
                    from_tuner: true
                })
            });

            if (response.ok) {
                const result = await response.json();
                this.handleGameResult(result);
            }
        } catch (error) {
            console.error('❌ Ошибка отправки аккорда:', error);
        }
    }

    handleGameResult(result) {
        /** Обработка результата проверки аккорда */
        if (result.correct) {
            // Правильный аккорд
            this.playSound('success');
            this.showVisualFeedback('success');

            if (result.next_chord) {
                // Задержка перед переходом к следующему аккорду
                setTimeout(() => {
                    this.gameState.currentChord = result.next_chord;
                    this.gameState.progress = result.progress;
                    this.updateGameUI();

                    // Озвучка следующего аккорда
                    setTimeout(() => {
                        this.playChordSound(result.next_chord);
                    }, 300);
                }, 600);
            } else {
                this.updateGameUI();
            }

            if (result.completed) {
                setTimeout(() => {
                    this.showGameCompleted(result.total_time);
                    this.stopGame();
                }, 1000);
            }
        } else if (result.detected && result.confidence > 0.3) {
            // Показываем информацию о распознанном аккорде (если уверенность > 30%)
            this.showNotification(`🎸 Распознан: ${result.detected} (${Math.round(result.confidence * 100)}%)`, 'info');
        }
    }

    updateGameUI() {
        /** Обновление пользовательского интерфейса игры */

        // Обновление отображения текущего аккорда
        if (this.currentChordDisplay) {
            this.currentChordDisplay.textContent = this.gameState.currentChord || '-';

            // Анимация появления нового аккорда
            this.currentChordDisplay.style.transform = 'scale(1.1)';
            setTimeout(() => {
                this.currentChordDisplay.style.transform = 'scale(1)';
            }, 300);
        }

        // Обновление прогресса
        if (this.progressDisplay) {
            this.progressDisplay.textContent = this.gameState.progress;
        }

        // Обновление последовательности аккордов
        if (this.chordSequence && this.gameState.sequence.length > 0) {
            this.renderChordSequence();
        }

        // Обновление информации об уровне
        this.updateLevelInfo();
    }

    updateLevelInfo() {
        /** Вывод информации о текущем уровне в консоль */
        const modeInfo = {
            'beginner': `Уровень: Легкий (${this.gameState.sequenceLength} аккордов)`,
            'intermediate': `Уровень: Средний (${this.gameState.sequenceLength} аккордов)`,
            'advanced': `Уровень: Сложный (${this.gameState.sequenceLength} аккордов)`,
            'pro': `Уровень: Продвинутый (${this.gameState.sequenceLength} аккордов)`
        };

        console.log(modeInfo[this.gameState.mode]);
    }

    renderChordSequence() {
        /**
         * Отображение последовательности аккордов
         * Каждый аккорд отображается с соответствующим классом:
         * - current - текущий аккорд
         * - completed - уже сыгранный аккорд
         */
        const sequenceHTML = this.gameState.sequence.map((chord, index) => {
            // Определяем статус аккорда
            const isCurrent = chord === this.gameState.currentChord;
            const isCompleted = this.gameState.sequence.indexOf(this.gameState.currentChord) > index;

            return `
                <span class="chord-in-sequence ${isCurrent ? 'current' : ''} ${isCompleted ? 'completed' : ''}">
                    ${chord}
                </span>
            `;
        }).join(' → ');  // Соединяем стрелками

        this.chordSequence.innerHTML = sequenceHTML;
    }

    showGameButtons() {
        /** Управление видимостью кнопок в зависимости от состояния игры */
        if (this.gameState.isPlaying) {
            this.startGameBtn.style.display = 'none';   // Скрываем кнопку старта
            this.stopGameBtn.style.display = 'block';   // Показываем кнопку остановки
        } else {
            this.startGameBtn.style.display = 'block';  // Показываем кнопку старта
            this.stopGameBtn.style.display = 'none';    // Скрываем кнопку остановки
            this.resetGameUI();                          // Сбрасываем интерфейс
        }
    }

    resetGameUI() {
        /** Сброс интерфейса игры в исходное состояние */
        if (this.gameTimer) this.gameTimer.textContent = '00:00';
        if (this.currentChordDisplay) this.currentChordDisplay.textContent = '-';
        if (this.progressDisplay) this.progressDisplay.textContent = '0/0';
        if (this.chordSequence) this.chordSequence.innerHTML = '';
        if (this.gameResult) this.gameResult.innerHTML = '';
        this.consecutive_silence_count = 0;  // Сбрасываем счетчик тишины
    }

    showGameCompleted(totalTime) {
        /** Показывает завершение игры (устаревший метод) */
        console.log('🎮 Игра завершена, показываем результаты...');

        // Скрытие старого блока результатов
        if (this.gameResult) {
            this.gameResult.innerHTML = '';
        }

        // Показ модального окна с результатами
        this.showGameResult(totalTime, this.gameState.sequence, this.gameState.mode);
    }

    showGameResult(totalTime, sequence, mode) {
        /** Показывает модальное окно с результатами игры */
        console.log('🎮 Показ результатов игры:', { totalTime, sequence, mode });

        // Воспроизведение звука завершения уровня
        this.playSound('levelComplete');

        // Поиск элементов модального окна
        const modal = document.getElementById('gameResultModal');
        const resultTime = document.getElementById('resultTime');
        const resultChords = document.getElementById('resultChords');
        const resultLevel = document.getElementById('resultLevel');
        const resultComment = document.getElementById('resultComment');
        const playAgainBtn = document.getElementById('playAgainBtn');
        const closeResultBtn = document.getElementById('closeResultBtn');

        if (!modal) {
            console.error('❌ Модальное окно результатов не найдено');
            // Fallback на старый метод
            this.showGameCompletedFallback(totalTime);
            return;
        }

        // Установка данных результатов
        resultTime.textContent = this.formatTime(totalTime);  // Форматируем время
        resultChords.textContent = sequence.length;           // Количество аккордов
        resultLevel.textContent = this.getModeName(mode);     // Название уровня

        // Определение комментария на основе времени
        const comment = this.getPerformanceComment(totalTime, sequence.length, mode);
        resultComment.textContent = comment.text;
        resultComment.className = `result-comment ${comment.type}`;

        // Обработчики кнопок
        playAgainBtn.onclick = () => {
            this.closeGameResult();
            this.startGame();  // Начинаем новую игру
        };

        closeResultBtn.onclick = () => {
            this.closeGameResult();  // Просто закрываем
        };

        // Закрытие по клику вне окна
        modal.onclick = (e) => {
            if (e.target === modal) {
                this.closeGameResult();
            }
        };

        // Закрытие по клавише ESC
        this.resultKeydownHandler = (e) => {
            if (e.key === 'Escape') {
                this.closeGameResult();
            }
        };
        document.addEventListener('keydown', this.resultKeydownHandler);

        // Отображение модального окна
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';  // Запрещаем прокрутку страницы

        console.log('✅ Модальное окно результатов показано');
    }

    closeGameResult() {
        /** Закрытие модального окна результатов */
        const modal = document.getElementById('gameResultModal');
        if (modal) {
            modal.style.display = 'none';
            document.body.style.overflow = 'auto';  // Возвращаем прокрутку
            if (this.resultKeydownHandler) {
                document.removeEventListener('keydown', this.resultKeydownHandler);
            }
        }
    }

    formatTime(seconds) {
        /**
         * Форматирование времени в формат MM:SS
         * @param {number} seconds - количество секунд
         * @returns {string} - отформатированное время
         */
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }

    getPerformanceComment(totalTime, chordCount, mode) {
        /**
         * Генерирует комментарий на основе времени прохождения
         * @param {number} totalTime - общее время в секундах
         * @param {number} chordCount - количество аккордов
         * @param {string} mode - уровень сложности
         * @returns {Object} - объект с текстом и типом комментария
         */

        // Время на аккорд в секундах
        const timePerChord = totalTime / chordCount;

        // Разные пороги для разных уровней сложности
        let thresholds;

        switch(mode) {
            case 'pro':
                thresholds = { master: 4, excellent: 8, good: 12, average: 20 };
                break;
            case 'advanced':
                thresholds = { master: 5, excellent: 10, good: 15, average: 25 };
                break;
            case 'intermediate':
                thresholds = { master: 6, excellent: 12, good: 18, average: 30 };
                break;
            case 'beginner':
            default:
                thresholds = { master: 7, excellent: 14, good: 21, average: 35 };
        }

        if (timePerChord < thresholds.master) {
            return {
                text: '🔥 Невероятно! Вы настоящий мастер гитары!',
                type: 'master'
            };
        } else if (timePerChord < thresholds.excellent) {
            return {
                text: '⭐ Отличный результат! Очень быстрая игра!',
                type: 'master'
            };
        } else if (timePerChord < thresholds.good) {
            return {
                text: '👍 Хороший темп! Продолжайте в том же духе!',
                type: 'good'
            };
        } else if (timePerChord < thresholds.average) {
            return {
                text: '💪 Неплохо! С практикой будет получаться быстрее!',
                type: 'good'
            };
        } else {
            return {
                text: '🎸 Практикуйтесь больше! Скорость придет с опытом!',
                type: 'slow'
            };
        }
    }

    // Fallback метод для старых результатов (если нет модального окна)
    showGameCompletedFallback(totalTime) {
        if (this.gameResult) {
            const sequenceText = this.gameState.sequence.join(' → ');
            const modeName = this.getModeName(this.gameState.mode);
            const levelDescription = this.getLevelDescription(this.gameState.mode);

            this.gameResult.innerHTML = `
                <div class="completion-message">
                    <h3>🎉 Поздравляем!</h3>
                    <p>Вы прошли последовательность за <strong>${this.formatTime(totalTime)}</strong></p>
                    <p><strong>Аккорды:</strong> ${sequenceText}</p>
                    <p><strong>Уровень:</strong> ${modeName}</p>
                    <p><strong>Описание:</strong> ${levelDescription}</p>
                    <p><strong>Количество аккордов в последовательности:</strong> ${this.gameState.sequenceLength}</p>
                    <p><strong>Всего доступно аккордов:</strong> ${this.gameState.totalChords}</p>
                    <button onclick="chordGame.startGame()" class="game-restart-btn">🔄 Играть снова</button>
                </div>
            `;
        }
    }

    getModeName(mode) {
        /** Преобразование кодового названия уровня в читаемое */
        const modes = {
            'beginner': 'Легкий',
            'intermediate': 'Средний',
            'advanced': 'Сложный',
            'pro': 'Продвинутый'
        };
        return modes[mode] || mode;
    }

    getLevelDescription(mode) {
        /** Описание уровней сложности */
        const descriptions = {
            'beginner': 'Простые аккорды для начинающих (5 аккордов)',
            'intermediate': 'Простые и средние аккорды (6 аккордов)',
            'advanced': 'Сложные баррэ аккорды (7 аккордов)',
            'pro': 'Все аккорды включая септаккорды и баррэ (7 аккордов)'
        };
        return descriptions[mode] || 'Неизвестный уровень';
    }

    showNotification(message, type = 'info', duration = 2000) {
        /** Показ временных уведомлений */
        if (type !== 'info' || !this.gameNotification) return;

        this.gameNotification.textContent = message;
        this.gameNotification.className = `game-notification ${type}`;
        this.gameNotification.style.display = 'block';

        // Автоматическое скрытие через указанное время
        setTimeout(() => {
            this.gameNotification.style.display = 'none';
        }, duration);
    }

    // Метод для получения статистики аккордов
    async getChordsStats() {
        try {
            const response = await fetch('/api/chords/stats');
            if (response.ok) {
                const data = await response.json();
                console.log('📊 Статистика аккордов:', data);
                return data;
            }
        } catch (error) {
            console.error('❌ Ошибка получения статистики:', error);
        }
        return null;
    }

    // Метод для показа информации об уровнях
    showLevelInfo() {
        const mode = this.modeSelect ? this.modeSelect.value : 'beginner';
        const levelInfo = {
            'beginner': {
                name: 'Легкий',
                chords: 'C, D, E, G, A, Am, Dm, Em',
                length: '5 аккордов',
                description: 'Идеально для начинающих'
            },
            'intermediate': {
                name: 'Средний',
                chords: 'Все легкие + C7, D7, E7, G7, A7, F',
                length: '6 аккордов',
                description: 'Добавлены септаккорды и простой баррэ'
            },
            'advanced': {
                name: 'Сложный',
                chords: 'B, Bm, Cm, Fm, Gm, F#',
                length: '7 аккордов',
                description: 'Только сложные баррэ аккорды'
            },
            'pro': {
                name: 'Продвинутый',
                chords: 'Все доступные аккорды',
                length: '7 аккордов',
                description: 'Максимальная сложность - все типы аккордов'
            }
        };

        const info = levelInfo[mode];
        const message = `
🎯 Уровень: ${info.name}
🎵 Аккорды: ${info.chords}
🔢 Длина: ${info.length}
📝 Описание: ${info.description}
        `;

        console.log(message);
    }
}

// Глобальный экземпляр игры для доступа из других файлов
let chordGame;