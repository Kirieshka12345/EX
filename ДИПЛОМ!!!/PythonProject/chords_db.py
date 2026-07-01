# Импортируем модуль для работы с SQLite (встроенная база данных)
import sqlite3


class ChordsDB:
    """
    Класс для работы с базой данных аккордов
    Отвечает за создание, наполнение и получение данных об аккордах
    """

    def __init__(self):
        """Конструктор класса - вызывается при создании объекта"""
        # Задаем путь к файлу базы данных (будет создан в той же папке)
        self.db_path = 'chords.db'
        # Инициализируем базу данных (создаем таблицу и заполняем данными)
        self.init_db()

    def init_db(self):
        """Инициализация базы данных - создает таблицу и заполняет начальными данными"""
        # Устанавливаем соединение с базой данных (создает файл, если его нет)
        conn = sqlite3.connect(self.db_path)
        # Создаем курсор - объект для выполнения SQL-запросов
        cursor = conn.cursor()

        # Создаем таблицу аккордов, если она еще не существует
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS chords (
                id INTEGER PRIMARY KEY AUTOINCREMENT,  -- Уникальный идентификатор (авто-инкремент)
                name TEXT NOT NULL,                    -- Название аккорда (обязательное поле)
                category TEXT NOT NULL,                -- Категория: major, minor, seventh, barre
                difficulty INTEGER DEFAULT 1           -- Сложность: 1-легкий, 2-средний, 3-сложный
            )
        ''')

        # Проверяем, есть ли уже данные в таблице
        cursor.execute("SELECT COUNT(*) FROM chords")
        # Получаем результат запроса (количество записей)
        count = cursor.fetchone()[0]

        # Если таблица пустая, заполняем начальными данными
        if count == 0:
            self._populate_initial_data(cursor)

        # Сохраняем изменения в базе данных (COMMIT)
        conn.commit()
        # Закрываем соединение с базой данных
        conn.close()

    def _populate_initial_data(self, cursor):
        """Заполняем начальными данными (приватный метод)"""
        # Список аккордов для добавления (название, категория, сложность)
        chords = [
            # Легкие аккорды (сложность 1) - открытые аккорды без баррэ
            ('C', 'major', 1),  # До мажор
            ('D', 'major', 1),  # Ре мажор
            ('E', 'major', 1),  # Ми мажор
            ('G', 'major', 1),  # Соль мажор
            ('A', 'major', 1),  # Ля мажор
            ('Dm', 'minor', 1),  # Ре минор
            ('Em', 'minor', 1),  # Ми минор
            ('Am', 'minor', 1),  # Ля минор

            # Средние аккорды (сложность 2) - септаккорды и простые баррэ
            ('C7', 'seventh', 2),  # До септаккорд
            ('D7', 'seventh', 2),  # Ре септаккорд
            ('E7', 'seventh', 2),  # Ми септаккорд
            ('G7', 'seventh', 2),  # Соль септаккорд
            ('A7', 'seventh', 2),  # Ля септаккорд
            ('F', 'barre', 2),  # Фа мажор (простое баррэ)

            # Сложные аккорды (сложность 3) - баррэ
            ('B', 'barre', 3),  # Си мажор
            ('Bm', 'barre', 3),  # Си минор
            ('Cm', 'barre', 3),  # До минор
            ('Fm', 'barre', 3),  # Фа минор
            ('Gm', 'barre', 3),  # Соль минор
            ('F#', 'barre', 3),  # Фа диез (F sharp)
        ]

        # Выполняем множественную вставку данных (executemany)
        # Вставляем все аккорды из списка одной операцией
        cursor.executemany(
            "INSERT INTO chords (name, category, difficulty) VALUES (?, ?, ?)",
            chords  # Список кортежей с данными
        )

    def get_all_chords(self):
        """Получить все аккорды из базы данных"""
        # Устанавливаем соединение с БД
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        # Выполняем запрос: выбираем все аккорды, сортируем по категории и имени
        cursor.execute("SELECT name, category, difficulty FROM chords ORDER BY category, name")
        # Получаем все результаты запроса (список кортежей)
        chords = cursor.fetchall()
        # Закрываем соединение
        conn.close()
        # Возвращаем список аккордов
        return chords

    def get_chords_by_category(self, category):
        """Получить аккорды по категории"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        # Выполняем запрос с параметром (WHERE category = ?)
        # Знак ? - это placeholder для безопасной подстановки значения
        cursor.execute("SELECT name, category, difficulty FROM chords WHERE category = ? ORDER BY name",
                       (category,))  # Передаем кортеж с одним элементом
        chords = cursor.fetchall()
        conn.close()
        return chords

    def get_chords_by_difficulty(self, difficulty):
        """Получить аккорды по уровню сложности"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        # Выбираем аккорды с указанной сложностью
        cursor.execute("SELECT name, category, difficulty FROM chords WHERE difficulty = ? ORDER BY name",
                       (difficulty,))
        chords = cursor.fetchall()
        conn.close()
        return chords

    def get_chords_by_difficulties(self, difficulties):
        """Получить аккорды по нескольким уровням сложности"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()

        # Создаем строку с плейсхолдерами для SQL-запроса
        # Например, если difficulties = [1, 2], то placeholders = "?,?"
        placeholders = ','.join('?' * len(difficulties))
        # Формируем запрос: SELECT ... WHERE difficulty IN (?,?)
        query = f"SELECT name, category, difficulty FROM chords WHERE difficulty IN ({placeholders}) ORDER BY name"

        # Выполняем запрос, передавая список сложностей как параметры
        cursor.execute(query, difficulties)
        chords = cursor.fetchall()
        conn.close()
        return chords


    def search_chords(self, query):
        """Поиск аккордов по названию (частичное совпадение)"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        # Используем LIKE для поиска подстроки (знак % означает любые символы)
        # Например, запрос "C" найдет "C", "C7", "Cm" и т.д.
        cursor.execute("SELECT name, category, difficulty FROM chords WHERE name LIKE ? ORDER BY name",
                       (f'%{query}%',))  # Добавляем % в начало и конец запроса
        chords = cursor.fetchall()
        conn.close()
        return chords



# Создаем глобальный экземпляр базы данных
# Этот объект будет импортироваться в другие файлы и использоваться для работы с БД
chords_db = ChordsDB()

