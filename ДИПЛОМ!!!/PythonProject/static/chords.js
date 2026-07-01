// Объявление класса ChordsManager для управления аккордами
class ChordsManager {
    constructor() {
        // Инициализация свойств класса
        this.chordsData = [];           // Массив для хранения всех аккордов из БД
        this.filteredChords = [];        // Массив для отфильтрованных аккордов
        this.isLoading = false;          // Флаг загрузки данных

        // Словарь с путями к изображениям схем аккордов
        // Ключ - название аккорда, значение - путь к файлу
        this.chordImages = {
            // Мажорные аккорды
            'C': 'chords/C.png',          // До мажор
            'D': 'chords/D.png',          // Ре мажор
            'E': 'chords/E.png',          // Ми мажор
            'F': 'chords/Fmagor.png',     // Фа мажор
            'G': 'chords/G.png',          // Соль мажор
            'A': 'chords/A.png',          // Ля мажор
            'B': 'chords/B.png',          // Си мажор

            // Минорные аккорды
            'Cm': 'chords/Cm.png',         // До минор
            'Dm': 'chords/Dm.png',         // Ре минор
            'Em': 'chords/Em.png',         // Ми минор
            'Fm': 'chords/Fm.png',         // Фа минор
            'Gm': 'chords/Gm.png',         // Соль минор
            'Am': 'chords/Am.png',         // Ля минор
            'Bm': 'chords/Bminor.png',     // Си минор

            // Септаккорды
            'C7': 'chords/C7.png',         // До септаккорд
            'D7': 'chords/D7.png',         // Ре септаккорд
            'E7': 'chords/E7.png',         // Ми септаккорд
            'G7': 'chords/G7.png',         // Соль септаккорд
            'A7': 'chords/A7.png',         // Ля септаккорд

            // Баррэ
            'F#': 'chords/Fs.png'          // Фа диез
        };

        // Словарь с путями к изображениям рук для аккордов
        // Временно все используют одно изображение
        this.chordHandImages = {
            // Мажорные аккорды
            'C': 'chords/Hand.png',
            'D': 'chords/Hand.png',
            'E': 'chords/Hand.png',
            'F': 'chords/Hand.png',
            'G': 'chords/Hand.png',
            'A': 'chords/Hand.png',
            'B': 'chords/Hand.png',

            // Минорные аккорды
            'Cm': 'chords/Hand.png',
            'Dm': 'chords/Hand.png',
            'Em': 'chords/Hand.png',
            'Fm': 'chords/Hand.png',
            'Gm': 'chords/Hand.png',
            'Am': 'chords/Hand.png',
            'Bm': 'chords/Hand.png',

            // Септаккорды
            'C7': 'chords/Hand.png',
            'D7': 'chords/Hand.png',
            'E7': 'chords/Hand.png',
            'G7': 'chords/Hand.png',
            'A7': 'chords/Hand.png',

            // Баррэ
            'F#': 'chords/Hand.png'
        };

        // Вызов методов инициализации
        this.initializeElements();        // Инициализация DOM элементов
        this.attachEventListeners();      // Привязка обработчиков событий
        this.initializeModal();           // Инициализация модального окна

        // Логирование в консоль
        console.log('🎶 Менеджер аккордов инициализирован');
    }

    initializeElements() {
        // Поиск и сохранение ссылок на DOM элементы
        this.chordsGrid = document.getElementById('chordsGrid');           // Сетка аккордов
        this.chordsLoading = document.getElementById('chordsLoading');     // Индикатор загрузки
        this.noChords = document.getElementById('noChords');               // Сообщение "нет аккордов"
        this.chordSearch = document.getElementById('chordSearch');         // Поле поиска
        this.categoryFilter = document.getElementById('categoryFilter');   // Фильтр по категории
        this.difficultyFilter = document.getElementById('difficultyFilter'); // Фильтр по сложности

        // Модальное окно и его элементы
        this.modal = document.getElementById('chordModal');                 // Само модальное окно
        this.closeBtn = document.querySelector('.close-btn');              // Кнопка закрытия
        this.chordImage = document.getElementById('chordImage');           // Изображение аккорда
        this.chordHandImage = document.getElementById('chordHandImage');   // Изображение руки
        this.chordName = document.getElementById('chordName');             // Название аккорда
        this.chordCategory = document.getElementById('chordCategory');     // Категория аккорда
        this.chordDifficulty = document.getElementById('chordDifficulty'); // Сложность аккорда

        // Кэш для загруженных аккордов (оптимизация)
        this.chordsCache = null;            // Хранилище кэшированных данных
        this.lastLoadTime = 0;              // Время последней загрузки
        this.cacheTimeout = 30000;           // Время жизни кэша (30 секунд)
    }

    attachEventListeners() {
        // Обработчики для фильтров аккордов
        if (this.chordSearch) {
            // При вводе текста в поиск - фильтруем с задержкой (debounce)
            this.chordSearch.addEventListener('input', () => this.debouncedFilterChords());
        }
        if (this.categoryFilter) {
            // При изменении категории - фильтруем сразу
            this.categoryFilter.addEventListener('change', () => this.filterChords());
        }
        if (this.difficultyFilter) {
            // При изменении сложности - фильтруем сразу
            this.difficultyFilter.addEventListener('change', () => this.filterChords());
        }

        // Обработчик для быстрого поиска по Enter
        if (this.chordSearch) {
            this.chordSearch.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {  // Если нажали Enter
                    this.filterChords();   // Фильтруем сразу без задержки
                }
            });
        }

        // Дебаунс для поиска (задержка перед фильтрацией)
        // Создаем функцию, которая будет вызываться не чаще чем раз в 300мс
        this.debouncedFilterChords = this.debounce(() => this.filterChords(), 300);
    }

    debounce(func, wait) {
        /**
         * Функция debounce - ограничивает частоту вызовов функции
         * @param {Function} func - функция для вызова
         * @param {number} wait - время задержки в мс
         * @returns {Function} - обернутая функция с задержкой
         */
        let timeout;  // Идентификатор таймера
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);  // Очищаем старый таймер
                func(...args);          // Вызываем исходную функцию
            };
            clearTimeout(timeout);       // Сбрасываем предыдущий таймер
            timeout = setTimeout(later, wait);  // Устанавливаем новый таймер
        };
    }

    initializeModal() {
        /** Инициализация модального окна и его обработчиков */
        console.log('🪟 Инициализация модального окна...');

        if (!this.modal) {
            console.error('❌ Модальное окно не найдено');
            return;
        }

        // Обработчик клика по кнопке закрытия
        this.closeBtn.addEventListener('click', () => this.closeModal());

        // Обработчик клика по фону модального окна
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) {  // Клик именно по фону, не по контенту
                this.closeModal();
            }
        });

        // Закрытие по клавише ESC
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.modal.style.display === 'flex') {
                this.closeModal();
            }
        });

        // Предзагрузка основных изображений (для быстрого отображения)
        this.preloadCommonImages();

        console.log('✅ Модальное окно инициализировано');
    }

    preloadCommonImages() {
        /**
         * Предзагрузка наиболее часто используемых изображений
         * Загружает картинки в фоне, чтобы они были в кэше браузера
         */
        const commonChords = ['C', 'G', 'D', 'Am', 'Em', 'F'];  // Самые популярные аккорды

        commonChords.forEach(chord => {
            if (this.chordImages[chord]) {
                const img = new Image();  // Создаем объект изображения
                img.src = "/static/" + this.chordImages[chord];  // Устанавливаем путь
            }
            if (this.chordHandImages[chord]) {
                const img = new Image();
                img.src = "/static/" + this.chordHandImages[chord];
            }
        });
    }

    async loadChords() {
        /**
         * Загрузка аккордов с сервера (асинхронная)
         * Использует кэширование для оптимизации
         */
        const currentTime = Date.now();  // Текущее время в миллисекундах

        // Проверяем кэш - если данные есть и не устарели
        if (this.chordsCache && (currentTime - this.lastLoadTime) < this.cacheTimeout) {
            console.log('📦 Используем кэшированные аккорды');
            this.chordsData = this.chordsCache;           // Берем из кэша
            this.filteredChords = [...this.chordsData];   // Копируем в фильтрованные
            this.renderChords();                            // Отображаем
            return;  // Выходим, не делая запрос к серверу
        }

        try {
            console.log('🎵 Загрузка аккордов...');
            this.isLoading = true;              // Устанавливаем флаг загрузки
            this.showLoadingState();            // Показываем индикатор загрузки

            // Отправляем GET запрос на сервер
            const response = await fetch('/api/chords');
            if (response.ok) {  // Если ответ успешный (статус 200)
                const data = await response.json();  // Парсим JSON ответ
                this.chordsData = data.chords;       // Сохраняем данные
                this.filteredChords = [...this.chordsData];  // Копируем

                // Сохраняем в кэш
                this.chordsCache = this.chordsData;
                this.lastLoadTime = Date.now();

                this.renderChords();  // Отображаем аккорды
                console.log(`✅ Загружено ${this.chordsData.length} аккордов`);
            } else {
                console.error('❌ Ошибка загрузки аккордов');
                this.showErrorState('Ошибка загрузки аккордов');
            }
        } catch (error) {
            console.error('❌ Ошибка загрузки аккордов:', error);
            this.showErrorState('Ошибка подключения к серверу');
        } finally {
            this.isLoading = false;  // Сбрасываем флаг загрузки (выполнится в любом случае)
        }
    }

    showLoadingState() {
        /** Показывает состояние загрузки, скрывает другие элементы */
        if (this.chordsLoading) {
            this.chordsLoading.style.display = 'block';      // Показываем загрузку
            this.chordsLoading.textContent = 'Загрузка аккордов...';
        }
        if (this.chordsGrid) {
            this.chordsGrid.style.display = 'none';          // Скрываем сетку
        }
        if (this.noChords) {
            this.noChords.style.display = 'none';            // Скрываем сообщение "нет аккордов"
        }
    }

    showErrorState(message) {
        /** Показывает сообщение об ошибке */
        if (this.chordsLoading) {
            this.chordsLoading.textContent = message;  // Заменяем текст на ошибку
        }
        if (this.chordsGrid) {
            this.chordsGrid.style.display = 'none';    // Скрываем сетку
        }
        if (this.noChords) {
            this.noChords.style.display = 'none';      // Скрываем сообщение "нет аккордов"
        }
    }

    filterChords() {
        /** Фильтрует аккорды по поиску, категории и сложности */
        if (this.isLoading) return;  // Если загрузка - выходим

        // Получаем значения фильтров (или пустые значения по умолчанию)
        const searchTerm = this.chordSearch ? this.chordSearch.value.toLowerCase().trim() : '';
        const category = this.categoryFilter ? this.categoryFilter.value : 'all';
        const difficulty = this.difficultyFilter ? parseInt(this.difficultyFilter.value) : 0;

        console.log(`🔍 Фильтрация: поиск="${searchTerm}", категория="${category}", сложность=${difficulty}`);

        // Фильтруем аккорды
        this.filteredChords = this.chordsData.filter(chord => {
            // Проверяем каждое условие
            const matchesSearch = chord.name.toLowerCase().includes(searchTerm);  // Поиск по названию
            const matchesCategory = category === 'all' || chord.category === category;  // Категория
            const matchesDifficulty = difficulty === 0 || chord.difficulty === difficulty;  // Сложность

            return matchesSearch && matchesCategory && matchesDifficulty;  // Все условия должны выполняться
        });

        this.renderChords();  // Отображаем отфильтрованные аккорды
    }

    renderChords() {
        /** Отображает аккорды в сетке */
        if (!this.chordsGrid) return;

        // Скрываем индикатор загрузки, показываем сетку
        this.chordsLoading.style.display = 'none';
        this.chordsGrid.style.display = 'grid';

        if (this.filteredChords.length === 0) {
            // Если нет аккордов после фильтрации
            this.chordsGrid.innerHTML = '';  // Очищаем сетку
            this.noChords.style.display = 'block';  // Показываем сообщение
            this.noChords.textContent = this.chordsData.length === 0 ?
                'Не удалось загрузить аккорды' : 'Аккорды не найдены';
            return;
        }

        this.noChords.style.display = 'none';  // Скрываем сообщение "нет аккордов"

        // Сортируем аккорды по названию для удобства
        const sortedChords = [...this.filteredChords].sort((a, b) => a.name.localeCompare(b.name));

        // Генерируем HTML для каждого аккорда
        const chordsHTML = sortedChords.map(chord => `
            <div class="chord-item" data-chord="${chord.name}" data-category="${chord.category}" data-difficulty="${chord.difficulty}">
                <div class="chord-name">${chord.name}</div>
                <div class="chord-meta">
                    <span class="chord-category">${this.getCategoryName(chord.category)}</span>
                    <span class="chord-difficulty">
                        ${this.renderDifficulty(chord.difficulty)}
                    </span>
                </div>
            </div>
        `).join('');  // Соединяем все элементы в одну строку

        // Вставляем HTML в сетку
        this.chordsGrid.innerHTML = chordsHTML;

        // Добавляем обработчики для кликов по аккордам
        this.attachChordItemListeners();

        console.log(`🎵 Отображено ${this.filteredChords.length} аккордов`);
    }

    attachChordItemListeners() {
        /** Привязывает обработчики событий к элементам аккордов */
        const chordItems = document.querySelectorAll('.chord-item');

        // Удаляем старые обработчики (заменяем элемент на его клон)
        chordItems.forEach(item => {
            item.replaceWith(item.cloneNode(true));
        });

        // Добавляем новые обработчики
        document.querySelectorAll('.chord-item').forEach(item => {
            // Обработчик клика по аккорду
            item.addEventListener('click', (e) => {
                const chordName = e.currentTarget.dataset.chord;  // Получаем название из data-атрибута
                console.log(`🎵 Клик по аккорду: ${chordName}`);

                // Ищем данные аккорда в отфильтрованном массиве
                const chordData = this.filteredChords.find(chord => chord.name === chordName);

                if (chordData) {
                    this.openChordModal(chordData);  // Открываем модальное окно
                } else {
                    console.error('❌ Данные аккорда не найдены:', chordName);
                }
            });

            // Эффект при наведении мыши
            item.addEventListener('mouseenter', () => {
                item.style.transform = 'translateY(-2px) scale(1.02)';
            });

            // Эффект при уходе мыши
            item.addEventListener('mouseleave', () => {
                item.style.transform = 'translateY(0) scale(1)';
            });
        });
    }

    openChordModal(chordData) {
        /** Открывает модальное окно с информацией об аккорде */
        console.log('🎵 Открытие модального окна для аккорда:', chordData);

        if (!chordData) {
            console.error('❌ Нет данных аккорда');
            return;
        }

        try {
            // Сначала устанавливаем название и информацию об аккорде
            this.chordName.textContent = chordData.name;  // Название аккорда
            this.chordCategory.textContent = this.getCategoryName(chordData.category);  // Категория
            this.chordDifficulty.innerHTML = this.renderDifficulty(chordData.difficulty);  // Сложность

            // Скрываем изображения до загрузки
            this.chordImage.style.opacity = '0';
            this.chordHandImage.style.opacity = '0';

            // Показываем модальное окно сразу
            this.modal.style.display = 'flex';
            document.body.style.overflow = 'hidden';  // Запрещаем прокрутку страницы

            // Загружаем изображения после показа модального окна
            this.loadChordImages(chordData.name);

            console.log('✅ Модальное окно открыто');

        } catch (error) {
            console.error('❌ Ошибка при открытии модального окна:', error);
            this.showNotification('Ошибка при загрузке аккорда', 'error');
        }
    }

    loadChordImages(chordName) {
        /** Загружает изображения для аккорда */

        // Загружаем основное изображение аккорда
        const imagePath = this.chordImages[chordName];
        if (imagePath) {
            this.loadImageWithFallback(
                this.chordImage,                              // Элемент img
                "/static/" + imagePath,                       // Путь к изображению
                "/static/image/guitar.png",                   // Заглушка при ошибке
                () => {
                    console.log('🖼️ Схема аккорда загружена:', imagePath);
                    setTimeout(() => {
                        this.chordImage.style.opacity = '1';  // Плавное появление
                    }, 50);
                }
            );
        } else {
            console.log('⚠️ Используем заглушку для схемы аккорда:', chordName);
            this.chordImage.src = "/static/image/guitar.png";
            setTimeout(() => {
                this.chordImage.style.opacity = '1';
            }, 50);
        }

        // Загружаем изображение руки
        const handImagePath = this.chordHandImages[chordName];
        if (handImagePath) {
            this.loadImageWithFallback(
                this.chordHandImage,
                "/static/" + handImagePath,
                "/static/image/guitar.png",
                () => {
                    console.log('🖐️ Изображение руки загружено:', handImagePath);
                    setTimeout(() => {
                        this.chordHandImage.style.opacity = '1';
                    }, 50);
                }
            );
        } else {
            console.log('⚠️ Используем заглушку для руки аккорда:', chordName);
            this.chordHandImage.src = "/static/image/guitar.png";
            setTimeout(() => {
                this.chordHandImage.style.opacity = '1';
            }, 50);
        }
    }

    loadImageWithFallback(imgElement, src, fallbackSrc, onLoadCallback) {
        /**
         * Загружает изображение с обработкой ошибок
         * @param {HTMLImageElement} imgElement - элемент img
         * @param {string} src - путь к изображению
         * @param {string} fallbackSrc - путь к запасному изображению
         * @param {Function} onLoadCallback - callback после загрузки
         */

        // Устанавливаем обработчики до изменения src
        imgElement.onload = () => {
            console.log('✅ Изображение загружено:', src);
            if (onLoadCallback) onLoadCallback();
        };

        imgElement.onerror = () => {
            console.error('❌ Ошибка загрузки изображения:', src);
            imgElement.src = fallbackSrc;  // Загружаем запасное изображение
            if (onLoadCallback) onLoadCallback();
        };

        // Устанавливаем src в последнюю очередь (запускает загрузку)
        imgElement.src = src;
    }

    closeModal() {
        /** Закрывает модальное окно */
        console.log('🪟 Закрытие модального окна');
        this.modal.style.display = 'none';
        document.body.style.overflow = 'auto';  // Возвращаем прокрутку страницы

        // Сбрасываем изображения для следующего открытия
        this.chordImage.style.opacity = '0';
        this.chordHandImage.style.opacity = '0';

        // Очищаем src чтобы избежать кэширования старых изображений
        this.chordImage.src = "";
        this.chordHandImage.src = "";
    }

    getCategoryName(category) {
        /** Преобразует английское название категории в русское */
        const categories = {
            'major': 'мажор',
            'minor': 'минор',
            'seventh': 'септаккорд',
            'barre': 'баррэ'
        };
        return categories[category] || category;  // Возвращает перевод или оригинал, если нет в словаре
    }

    renderDifficulty(level) {
        /**
         * Отображает сложность в виде точек
         * @param {number} level - уровень сложности (1-3)
         * @returns {string} - HTML строка с точками
         */
        const dots = [];
        for (let i = 1; i <= 3; i++) {
            dots.push(`<span class="difficulty-dot ${i <= level ? 'active' : ''}"></span>`);
        }
        return dots.join('');  // Возвращает строку из трех точек
    }

    // Метод для быстрого поиска аккорда по имени
    findChordByName(name) {
        return this.chordsData.find(chord => chord.name === name);
    }

    // Метод для получения аккордов по категории
    getChordsByCategory(category) {
        return this.chordsData.filter(chord => chord.category === category);
    }

    // Метод для получения аккордов по сложности
    getChordsByDifficulty(difficulty) {
        return this.chordsData.filter(chord => chord.difficulty === difficulty);
    }

    // Метод для сброса фильтров
    resetFilters() {
        if (this.chordSearch) this.chordSearch.value = '';
        if (this.categoryFilter) this.categoryFilter.value = 'all';
        if (this.difficultyFilter) this.difficultyFilter.value = '0';

        this.filteredChords = [...this.chordsData];  // Восстанавливаем все аккорды
        this.renderChords();
    }

    // Метод для показа уведомлений
    showNotification(message, type = 'info') {
        /**
         * Создает и показывает временное уведомление
         * @param {string} message - текст уведомления
         * @param {string} type - тип (info, error, success)
         */

        // Создаем элемент уведомления
        const notification = document.createElement('div');
        notification.className = `chord-notification ${type}`;
        notification.textContent = message;

        // Применяем стили напрямую
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#ff4444' : type === 'success' ? '#00ff88' : '#333'};
            color: white;
            padding: 12px 20px;
            border-radius: 8px;
            z-index: 10001;
            font-weight: bold;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;

        // Добавляем на страницу
        document.body.appendChild(notification);

        // Автоматическое скрытие через 3 секунды
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 3000);
    }

    // Метод для обновления данных аккордов
    async refreshChords() {
        // Очищаем кэш
        this.chordsCache = null;
        this.lastLoadTime = 0;

        // Перезагружаем аккорды
        await this.loadChords();
    }

    // Метод для получения статистики
    getStatistics() {
        /**
         * Собирает статистику по аккордам
         * @returns {Object} - объект со статистикой
         */
        const total = this.chordsData.length;  // Общее количество
        const byCategory = {};  // По категориям
        const byDifficulty = {};  // По сложности

        this.chordsData.forEach(chord => {
            // Статистика по категориям
            if (!byCategory[chord.category]) {
                byCategory[chord.category] = 0;
            }
            byCategory[chord.category]++;

            // Статистика по сложности
            if (!byDifficulty[chord.difficulty]) {
                byDifficulty[chord.difficulty] = 0;
            }
            byDifficulty[chord.difficulty]++;
        });

        return {
            total,
            byCategory,
            byDifficulty
        };
    }
}

// Глобальный экземпляр менеджера аккордов (будет создан позже)
let chordsManager;