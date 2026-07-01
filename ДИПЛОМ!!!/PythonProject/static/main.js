class AppInitializer {
    /**
     * Класс для инициализации всех компонентов приложения
     * Создает экземпляры тюнера, игры и менеджера аккордов
     * Управляет переключением между вкладками
     */
    constructor() {
        // Свойства класса для хранения экземпляров компонентов
        this.tunerUI = null;           // Экземпляр интерфейса тюнера
        this.chordGame = null;          // Экземпляр игры
        this.chordsManager = null;      // Экземпляр менеджера аккордов
        this.currentTab = 'tuner';      // Текущая активная вкладка (по умолчанию тюнер)

        // Запуск инициализации приложения
        this.initializeApp();
    }

    initializeApp() {
        /**
         * Основной метод инициализации приложения
         * Вызывает все необходимые методы настройки
         */
        try {
            // Инициализация всех компонентов
            this.initializeTuner();          // Создание тюнера
            this.initializeGame();            // Создание игры
            this.initializeChords();          // Создание менеджера аккордов
            this.setupTabNavigation();        // Настройка переключения вкладок
            this.setupModalHandlers();        // Настройка обработчиков модальных окон

            console.log('✅ Приложение успешно инициализировано');
        } catch (error) {
            console.error('❌ Ошибка инициализации приложения:', error);
        }
    }

    initializeTuner() {
        /** Создание экземпляра тюнера */
        this.tunerUI = new GuitarTunerUI();           // Создаем новый объект тюнера
        window.tunerUI = this.tunerUI;                 // Делаем глобально доступным
        // window - глобальный объект браузера, теперь tunerUI доступен из консоли и других скриптов
    }

    initializeGame() {
        /** Создание экземпляра игры */
        chordGame = new ChordGame();                    // Создаем новый объект игры
        this.chordGame = chordGame;                      // Сохраняем ссылку в свойстве класса
        // chordGame - глобальная переменная (объявлена в game.js)
    }

    initializeChords() {
        /** Создание экземпляра менеджера аккордов */
        this.chordsManager = new ChordsManager();        // Создаем новый объект менеджера аккордов
        // chordsManager будет доступен через this.chordsManager
    }

    setupTabNavigation() {
        /**
         * Настройка переключения между вкладками
         * Находит все кнопки вкладок и добавляет обработчики кликов
         */
        const tabButtons = document.querySelectorAll('.tab-btn');  // Все кнопки с классом .tab-btn

        tabButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tabName = e.target.dataset.tab;  // Получаем имя вкладки из data-tab атрибута
                this.switchTab(tabName);               // Переключаемся на выбранную вкладку
            });
        });
    }

    setupModalHandlers() {
        /**
         * Настройка обработчиков для модальных окон
         * В частности, для закрытия по клавише ESC
         */
        // Обработчик нажатия клавиш на всем документе
        document.addEventListener('keydown', (e) => {
            const resultModal = document.getElementById('gameResultModal');  // Модальное окно результатов

            // Если нажали ESC и модальное окно открыто (display: flex)
            if (e.key === 'Escape' && resultModal && resultModal.style.display === 'flex') {
                if (window.chordGame) {  // Проверяем, существует ли игра
                    window.chordGame.closeGameResult();  // Закрываем модальное окно
                }
            }
        });
    }

    switchTab(tabName) {
        /**
         * Переключение между вкладками приложения
         * @param {string} tabName - имя вкладки ('tuner', 'songs', 'chords')
         */
        console.log(`🔄 Переключение на вкладку: ${tabName}`);

        // Обновляем активные кнопки вкладок
        document.querySelectorAll('.tab-btn').forEach(btn => {
            // Добавляем класс active если data-tab совпадает с tabName, иначе убираем
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Скрываем весь контент (все вкладки)
        document.getElementById('tuner-content').style.display = 'none';
        document.getElementById('songs-content').style.display = 'none';
        document.getElementById('chords-content').style.display = 'none';
        document.querySelector('.top-instruction-panel').style.display = 'none';  // Панель инструкций

        // Показываем нужный контент в зависимости от выбранной вкладки
        switch(tabName) {
            case 'tuner':  // Вкладка тюнера
                document.getElementById('tuner-content').style.display = 'flex';  // Показываем тюнер
                document.querySelector('.top-instruction-panel').style.display = 'block';  // Показываем инструкцию
                this.currentTab = 'tuner';  // Запоминаем текущую вкладку
                console.log('🎸 Активирован тюнер');
                break;

            case 'songs':  // Вкладка игры (songs - историческое название)
                document.getElementById('songs-content').style.display = 'block';  // Показываем игру
                this.currentTab = 'songs';
                console.log('🎮 Активирована игра');
                break;

            case 'chords':  // Вкладка библиотеки аккордов
                document.getElementById('chords-content').style.display = 'block';  // Показываем аккорды
                this.currentTab = 'chords';
                console.log('🎶 Активированы аккорды');

                // Загружаем аккорды при первом открытии вкладки
                if (this.chordsManager) {
                    this.chordsManager.loadChords();  // Загружаем данные с сервера
                }
                break;
        }
    }
}

// Запуск приложения после полной загрузки DOM
document.addEventListener('DOMContentLoaded', () => {
    /**
     * Событие DOMContentLoaded срабатывает когда HTML документ полностью загружен и распарсен
     * Не ждет загрузки стилей, изображений и других ресурсов
     */
    window.app = new AppInitializer();  // Создаем экземпляр приложения и сохраняем в глобальной переменной
});