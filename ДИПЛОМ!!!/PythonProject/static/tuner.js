class GuitarTunerUI {
    /**
     * Класс для управления пользовательским интерфейсом тюнера
     * Отвечает за отображение частоты, ноты, управление режимами (auto/manual)
     * Взаимодействует с сервером через API
     */
    constructor() {
        // Состояние тюнера
        this.isRunning = false;          // Флаг работы тюнера
        this.updateInterval = null;       // ID интервала обновления статуса
        this.currentMode = 'auto';        // Текущий режим ('auto' или 'manual')
        this.targetString = null;         // Целевая струна в ручном режиме
        this.manualSelection = false;     // Флаг ручного выбора струны
        this.currentNote = '--';          // Текущая распознанная нота
        this.currentFrequency = 0;         // Текущая частота в Hz

        // Инициализация
        this.initializeElements();         // Поиск DOM элементов
        this.attachEventListeners();       // Привязка обработчиков
        this.startTuner();                 // Запуск тюнера

        console.log('🎸 Тюнер инициализирован');
    }

    initializeElements() {
        /** Поиск и сохранение ссылок на DOM элементы */

        // Элементы тюнера
        this.autoBtn = document.getElementById('autoBtn');                 // Кнопка переключения AUTO/MANUAL
        this.frequency = document.getElementById('frequency');             // Отображение частоты
        this.note = document.getElementById('note');                       // Отображение ноты
        this.stringButtons = document.querySelectorAll('.string-side-btn'); // Все кнопки струн
        this.instructionText = document.getElementById('instructionText'); // Текст инструкции
        this.arrowUp = document.querySelector('.arrow.up');                // Стрелка вверх (слишком низко)
        this.arrowDown = document.querySelector('.arrow.down');            // Стрелка вниз (слишком высоко)
    }

    attachEventListeners() {
        /** Привязка обработчиков событий к элементам */

        // Обработчик кнопки AUTO/MANUAL
        this.autoBtn.addEventListener('click', () => this.setAutoMode());

        // Обработчики для кнопок струн
        this.stringButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();      // Отменяем стандартное поведение браузера
                e.stopPropagation();      // Останавливаем всплытие события

                const stringNote = e.target.dataset.note;  // Получаем ноту из data-note атрибута
                console.log('🎸 Нажата струна:', stringNote);

                this.setManualMode(stringNote);  // Устанавливаем ручной режим для этой струны
            });
        });
    }

    async startTuner() {
        /**
         * Запуск тюнера - отправляет запрос на сервер для начала прослушивания
         */
        try {
            console.log('🚀 Автозапуск тюнера...');

            // POST запрос на сервер для запуска тюнера
            const response = await fetch('/start', {
                method: 'POST'
            });

            if (response.ok) {
                const result = await response.json();  // Парсим JSON ответ
                console.log('✅ Тюнер запущен:', result);

                if (result.status === 'started') {
                    this.isRunning = true;                     // Устанавливаем флаг работы
                    this.startUpdates();                        // Запускаем периодическое обновление статуса
                    this.instructionText.textContent = 'Слушаю... Дерните струну';  // Обновляем инструкцию
                } else {
                    console.error('❌ Ошибка запуска:', result.message);
                    this.instructionText.textContent = 'Ошибка запуска: ' + (result.message || 'неизвестная ошибка');
                }
            } else {
                console.error('❌ Ошибка HTTP:', response.status);
            }
        } catch (error) {
            console.error('❌ Ошибка запуска тюнера:', error);
            this.instructionText.textContent = 'Ошибка подключения к серверу';
        }
    }

    async setAutoMode() {
        /**
         * Переключение в автоматический режим
         * Тюнер сам определяет, какая струна звучит
         */
        try {
            console.log('🔄 Устанавливаю AUTO режим...');

            // POST запрос для установки авто режима
            const response = await fetch('/auto_mode', {
                method: 'POST'
            });

            if (response.ok) {
                const result = await response.json();
                console.log('✅ AUTO режим установлен:', result);

                // Обновляем состояние
                this.currentMode = 'auto';
                this.targetString = null;
                this.manualSelection = false;

                // Обновляем отображение
                this.updateModeDisplay();
                this.instructionText.textContent = 'AUTO режим - определяю струну';

            } else {
                console.error('❌ Ошибка AUTO режима:', response.status);
            }
        } catch (error) {
            console.error('❌ Ошибка установки AUTO режима:', error);
        }
    }

    async setManualMode(stringNote) {
        /**
         * Переключение в ручной режим для конкретной струны
         * @param {string} stringNote - нота выбранной струны (например, 'E4', 'B')
         */
        try {
            console.log(`🔄 Устанавливаю ручной режим для струны: ${stringNote}`);

            // POST запрос для установки целевой струны
            const response = await fetch(`/set_string/${stringNote}`, {
                method: 'POST'
            });

            if (response.ok) {
                const result = await response.json();
                console.log('✅ Ручной режим установлен:', result);

                if (result.status === 'success') {
                    // Обновляем состояние
                    this.currentMode = 'manual';
                    this.targetString = stringNote;
                    this.manualSelection = true;

                    // Обновляем отображение
                    this.updateModeDisplay();
                    this.instructionText.textContent = `Настраиваю струну ${stringNote}`;
                }
            } else {
                console.error(`❌ Ошибка установки струны ${stringNote}:`, response.status);
            }
        } catch (error) {
            console.error('❌ Ошибка установки ручного режима:', error);
        }
    }

    updateModeDisplay() {
        /**
         * Обновляет отображение режима на кнопках
         * Подсвечивает активную струну в ручном режиме
         */
        console.log(`🔄 Обновление дисплея: режим=${this.currentMode}, струна=${this.targetString}, manualSelection=${this.manualSelection}`);

        // Обновляем кнопку AUTO/MANUAL
        this.autoBtn.classList.toggle('active', this.currentMode === 'auto');  // Добавляем active если авто режим
        this.autoBtn.textContent = this.currentMode === 'auto' ? 'AUTO' : 'MANUAL';  // Меняем текст

        // Обновляем кнопки струн
        this.stringButtons.forEach(btn => {
            btn.classList.remove('active', 'tuned');  // Сбрасываем все классы

            // Если ручной режим и выбрана струна - подсвечиваем её
            if (this.currentMode === 'manual' && this.manualSelection && btn.dataset.note === this.targetString) {
                btn.classList.add('active');
                console.log(`✅ Вручную активирована струна: ${this.targetString}`);
            }
        });
    }

    startUpdates() {
        /** Запуск периодического обновления статуса с сервера */
        console.log('🔄 Запуск обновлений статуса...');
        // Устанавливаем интервал обновления каждые 200 мс (5 раз в секунду)
        this.updateInterval = setInterval(() => this.updateStatus(), 200);
    }

    stopUpdates() {
        /** Остановка периодического обновления статуса */
        if (this.updateInterval) {
            clearInterval(this.updateInterval);  // Очищаем интервал
            this.updateInterval = null;
            console.log('🛑 Обновления статуса остановлены');
        }
    }

    async updateStatus() {
        /**
         * Получение текущего статуса с сервера и обновление отображения
         */
        if (!this.isRunning) return;  // Если тюнер не запущен - выходим

        try {
            // GET запрос для получения статуса
            const response = await fetch('/status');
            if (!response.ok) {
                console.error('❌ Ошибка получения статуса:', response.status);
                return;
            }

            const data = await response.json();  // Парсим данные
            this.updateDisplay(data);  // Обновляем отображение

        } catch (error) {
            console.error('❌ Ошибка обновления статуса:', error);
        }
    }

    updateDisplay(data) {
        /**
         * Обновление пользовательского интерфейса на основе данных с сервера
         * @param {Object} data - данные от сервера (частота, нота, инструкции)
         */
        if (!data || !data.frequency) return;

        // ШИРОКИЙ диапазон для всех струн: 80-400 Hz
        const minFreq = 80;   // Нижняя граница (ниже 6-й струны)
        const maxFreq = 400;  // Верхняя граница (выше 1-й струны)

        // Проверяем, находится ли частота в допустимом диапазоне
        if (data.frequency < minFreq || data.frequency > maxFreq) {
            this.frequency.textContent = '--';  // Не показываем частоту вне диапазона
            this.note.textContent = '--';
            this.currentNote = '--';
            this.currentFrequency = 0;
            this.instructionText.textContent = 'Дерните струну';
            return;
        }

        console.log('📊 Данные от сервера:', data);

        // Обновляем отображение частоты (с одним знаком после запятой)
        this.frequency.textContent = data.frequency > 0 ? data.frequency.toFixed(1) : '--';
        this.note.textContent = data.note || '--';  // Нота или -- если нет
        this.currentNote = data.note || '--';       // Сохраняем для других модулей
        this.currentFrequency = data.frequency || 0; // Сохраняем частоту

        // Обновляем текстовую инструкцию
        if (data.tuning_instruction) {
            this.instructionText.textContent = data.tuning_instruction;
        }

        // Обновляем направление стрелок
        this.updateDirectionArrows(data.tuning_direction);

        // Обновляем активную струну (если есть нота и не ручной режим)
        if (data.note && data.note !== '--' && (!this.manualSelection || this.currentMode === 'auto')) {
            this.updateActiveString(data.note, data.is_tuned);
        }
    }

    updateDirectionArrows(direction) {
        /**
         * Обновляет отображение стрелок направления настройки
         * @param {string} direction - направление ('too_low', 'too_high', 'tuned')
         */
        if (!this.arrowUp || !this.arrowDown) return;

        // Сначала убираем активные классы со всех стрелок
        this.arrowUp.classList.remove('active');
        this.arrowDown.classList.remove('active');

        // Включаем нужную стрелку в зависимости от направления
        if (direction === 'too_low') {
            this.arrowUp.classList.add('active');      // Слишком низко - нужно подтянуть (стрелка вверх)
        } else if (direction === 'too_high') {
            this.arrowDown.classList.add('active');    // Слишком высоко - нужно ослабить (стрелка вниз)
        }
    }

    updateActiveString(note, isTuned) {
        /**
         * Подсвечивает активную струну на основе распознанной ноты
         * @param {string} note - распознанная нота
         * @param {boolean} isTuned - настроена ли струна
         */

        // Снимаем все выделения
        this.stringButtons.forEach(btn => {
            btn.classList.remove('active', 'tuned');
        });

        // Находим кнопку струны, соответствующую распознанной ноте
        const activeString = Array.from(this.stringButtons).find(
            btn => btn.dataset.note === note
        );

        if (activeString) {
            activeString.classList.add('active');  // Подсвечиваем активную струну
            if (isTuned) {
                activeString.classList.add('tuned');  // Добавляем специальный класс для настроенной струны
                console.log(`🎉 Струна ${note} настроена!`);
            }
        }
    }

    resetDisplay() {
        /** Сброс дисплея в исходное состояние */

        this.frequency.textContent = '--';          // Сбрасываем частоту
        this.note.textContent = '--';                // Сбрасываем ноту
        this.currentNote = '--';                      // Сбрасываем текущую ноту
        this.currentFrequency = 0;                     // Сбрасываем частоту
        this.instructionText.textContent = 'Дерните струну';  // Сбрасываем инструкцию
        this.manualSelection = false;                   // Сбрасываем ручной выбор

        // Сбрасываем стрелки
        this.arrowUp?.classList.remove('active');      // ?. - опциональная цепочка (если элемент существует)
        this.arrowDown?.classList.remove('active');

        // Сбрасываем подсветку струн
        this.stringButtons.forEach(btn => {
            btn.classList.remove('active', 'tuned');
        });

        console.log('🔄 Дисплей сброшен');
    }
}