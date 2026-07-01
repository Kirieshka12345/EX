# Импорт необходимых библиотек и модулей
from flask import Flask, render_template, request, jsonify  # Flask веб-фреймворк и утилиты
import numpy as np  # Библиотека для числовых вычислений
import pyaudio  # Библиотека для работы с аудио
import threading  # Модуль для многопоточности
import time  # Модуль для работы со временем
from collections import deque  # Коллекция для работы с очередями
import math  # Математические функции
import librosa  # Библиотека для анализа аудио (распознавание аккордов)
import sounddevice as sd  # Альтернативная библиотека для аудио (для распознавания аккордов)
from chords_db import chords_db  # Импорт модуля базы данных аккордов
import sqlite3  # База данных SQLite
import random  # Генерация случайных чисел

# Создание экземпляра Flask приложения
app = Flask(__name__)

# Константы для тюнера - целевые частоты гитарных струн в Герцах
STRING_FREQUENCIES = {
    'E4': 329.63,  # 1-я струна (самая тонкая) - Ми высокой октавы
    'B': 246.94,  # 2-я струна - Си
    'G': 196.00,  # 3-я струна - Соль
    'D': 146.83,  # 4-я струна - Ре
    'A': 110.00,  # 5-я струна - Ля
    'E2': 163.00  # 6-я струна (самая толстая) - Ми низкой октавы
}

# Отображаемые названия струн для пользовательского интерфейса
STRING_NAMES = {
    'E4': 'E (1st)',  # Первая струна
    'B': 'B (2nd)',  # Вторая струна
    'G': 'G (3rd)',  # Третья струна
    'D': 'D (4th)',  # Четвертая струна
    'A': 'A (5th)',  # Пятая струна
    'E2': 'E (6th)'  # Шестая струна
}

# Константы для распознавания аккордов
NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']  # Названия нот

# Шаблоны аккордов для распознавания (хроматические векторы)
CHORD_TEMPLATES = {
    # Баррэ аккорды (сложность 3)
    'B': [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1],  # B-D#-F# (си-диез-фа-диез)
    'Bm': [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],  # B-D-F# (си-ре-фа-диез)
    'Cm': [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],  # C-D#-G (до-диез-соль)
    'Fm': [1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0],  # F-G#-C (фа-соль-диез-до)
    'Gm': [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],  # G-A#-D (соль-ля-диез-ре)

    # Простые баррэ (сложность 2)
    'F': [1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0],  # F-A-C (фа-ля-до)
    'F#': [0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],  # F#-A#-C# (фа-диез-ля-диез-до-диез)

    # Мажорные аккорды (сложность 1)
    'C': [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0],  # C-E-G (до-ми-соль)
    'D': [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0],  # D-F#-A (ре-фа-диез-ля)
    'E': [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],  # E-G#-B (ми-соль-диез-си)
    'G': [0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1],  # G-B-D (соль-си-ре)
    'A': [0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],  # A-C#-E (ля-до-диез-ми)

    # Минорные аккорды (сложность 1)
    'Am': [1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],  # A-C-E (ля-до-ми)
    'Dm': [0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0],  # D-F-A (ре-фа-ля)
    'Em': [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1],  # E-G-B (ми-соль-си)

    # Септаккорды (сложность 2)
    'A7': [0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],  # A-C#-E-G (ля-до-диез-ми-соль)
    'C7': [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],  # C-E-G-Bb (до-ми-соль-си-бемоль)
    'D7': [1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1],  # D-F#-A-C (ре-фа-диез-ля-до)
    'E7': [0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1],  # E-G#-B-D (ми-соль-диез-си-ре)
    'G7': [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1],  # G-B-D-F (соль-си-ре-фа)
}

# Нормализуем шаблоны аккордов (приводим к единичной длине вектора)
for chord in CHORD_TEMPLATES:
    template = np.array(CHORD_TEMPLATES[chord])  # Конвертируем в numpy array
    CHORD_TEMPLATES[chord] = template / np.linalg.norm(template)  # Нормализуем




class FastChordRecognizer:
    """Быстрый распознаватель аккордов для игрового режима"""

    def __init__(self):
        """Инициализация распознавателя аккордов"""
        self.SR = 11025  # Уменьшенная частота дискретизации для скорости (Гц)
        self.DURATION = 1.0  # Уменьшенная длительность анализа (секунды)
        self.HOP = int(self.SR * 0.3)  # Размер шага для более частых обновлений (сэмплы)
        self.buffer = np.zeros(int(self.SR * self.DURATION))  # Буфер для аудио данных
        self.is_listening = False  # Флаг прослушивания
        self.stream = None  # Аудио поток
        self.last_processed = 0  # Время последней обработки
        self.processing_interval = 0.1  # Интервал обработки (100 мс)
        self.cache = {}  # Кэш результатов для быстрого доступа
        self.current_game_sequence = None  # Текущая последовательность аккордов игры

        # Пороги для определения тишины
        self.silence_threshold = 0.01  # Порог громкости для тишины
        self.min_amplitude = 0.02  # Минимальная амплитуда для распознавания
        self.consecutive_silence = 0  # Счетчик последовательных тихих кадров
        self.max_silence_frames = 3  # Максимум тихих кадров перед сбросом

    def set_game_sequence(self, sequence):
        """Установить текущую последовательность аккордов игры"""
        self.current_game_sequence = sequence  # Сохраняем последовательность для быстрого поиска

    def start_listening(self):
        """Запуск прослушивания для распознавания аккордов"""
        try:
            if self.stream is None:  # Если поток еще не создан
                self.stream = sd.InputStream(  # Создаем входной аудио поток
                    samplerate=self.SR,  # Частота дискретизации
                    channels=1,  # Моно канал
                    dtype='float32',  # Тип данных с плавающей точкой
                    blocksize=self.HOP  # Размер блока
                )
            self.is_listening = True  # Устанавливаем флаг прослушивания
            self.stream.start()  # Запускаем поток
            return True  # Успешный запуск
        except Exception as e:
            print(f"Chord recognition microphone error: {e}")  # Логируем ошибку
            return False  # Ошибка запуска

    def stop_listening(self):
        """Остановка прослушивания"""
        self.is_listening = False  # Сбрасываем флаг прослушивания
        if self.stream:  # Если поток существует
            self.stream.stop()  # Останавливаем поток
            self.stream.close()  # Закрываем поток
            self.stream = None  # Обнуляем ссылку

    def is_silence(self, audio_data):
        """Проверяет, является ли аудио тишиной"""
        rms = np.sqrt(np.mean(audio_data ** 2))  # Вычисляем RMS (среднеквадратичное значение) громкости

        if rms < self.silence_threshold:  # Если громкость ниже порога
            self.consecutive_silence += 1  # Увеличиваем счетчик тишины
            return True  # Это тишина
        else:
            self.consecutive_silence = 0  # Сбрасываем счетчик тишины
            return False  # Это не тишина

    def has_sufficient_amplitude(self, audio_data):
        """Проверяет, достаточно ли громкий сигнал для анализа"""
        peak_amplitude = np.max(np.abs(audio_data))  # Находим пиковую амплитуду
        return peak_amplitude > self.min_amplitude  # Проверяем порог

    def get_current_chord_fast(self):
        """Быстрое получение текущего распознанного аккорда"""
        try:
            if not self.is_listening or self.stream is None:  # Если не слушаем
                return None, 0.0  # Возвращаем пустой результат

            current_time = time.time()  # Текущее время

            # Проверяем, не обрабатывали ли мы недавно (для оптимизации)
            if current_time - self.last_processed < self.processing_interval:
                # Используем кэшированный результат
                return self.cache.get('last_chord'), self.cache.get('last_confidence', 0.0)

            # Читаем аудио данные из потока
            audio_data, overflowed = self.stream.read(self.HOP)
            audio_data = audio_data.flatten()  # Преобразуем в одномерный массив

            # Проверяем на тишину
            if self.is_silence(audio_data):
                # Если слишком много тихих кадров подряд, сбрасываем кэш
                if self.consecutive_silence >= self.max_silence_frames:
                    self.cache['last_chord'] = None
                    self.cache['last_confidence'] = 0.0
                return None, 0.0  # Возвращаем пустой результат для тишины

            # Проверяем достаточную громкость
            if not self.has_sufficient_amplitude(audio_data):
                return None, 0.0  # Сигнал слишком слабый

            # Обновляем буфер (скользящее окно)
            self.buffer = np.concatenate([self.buffer[len(audio_data):], audio_data])

            # Быстрое вычисление хромаграммы с уменьшенным FFT
            chroma = librosa.feature.chroma_stft(
                y=self.buffer,  # Аудио данные
                sr=self.SR,  # Частота дискретизации
                n_chroma=12,  # 12 полутонов
                n_fft=1024  # Уменьшенный FFT для скорости
            )
            chroma_mean = np.mean(chroma, axis=1)  # Усредняем по времени

            # Проверяем общую энергию хромаграммы
            chroma_energy = np.sum(chroma_mean)  # Суммарная энергия
            if chroma_energy < 0.1:  # Порог энергии хромаграммы
                return None, 0.0  # Слишком слабая хромаграмма

            # Быстрое распознавание с учетом последовательности игры
            chord, score = self.recognize_chord_fast(chroma_mean)  # Распознаем аккорд

            # Кэшируем результат для будущих запросов
            self.cache['last_chord'] = chord
            self.cache['last_confidence'] = score
            self.last_processed = current_time  # Обновляем время последней обработки

            return chord, score  # Возвращаем результат

        except Exception as e:
            print(f"Fast chord recognition error: {e}")  # Логируем ошибку
            return None, 0.0  # Возвращаем пустой результат при ошибке

    def recognize_chord_fast(self, chroma):
        """Быстрое сравнение только с аккордами из игры"""
        if np.linalg.norm(chroma) == 0:  # Если хромаграмма нулевая
            return None, 0.0  # Возвращаем пустой результат

        chroma = chroma / np.linalg.norm(chroma)  # Нормализуем хромаграмму
        best_match = None  # Лучшее совпадение
        best_score = -1  # Лучший счет

        # Если есть последовательность игры, проверяем только её аккорды
        # Иначе проверяем все известные аккорды
        chords_to_check = self.current_game_sequence if self.current_game_sequence else list(CHORD_TEMPLATES.keys())

        for chord in chords_to_check:  # Для каждого аккорда в списке
            if chord in CHORD_TEMPLATES:  # Если аккорд есть в шаблонах
                template = CHORD_TEMPLATES[chord]  # Получаем шаблон
                score = np.dot(chroma, template)  # Вычисляем косинусное сходство

                if score > best_score:  # Если это лучшее совпадение
                    best_score = score  # Обновляем лучший счет
                    best_match = chord  # Обновляем лучшее совпадение

        # Пониженный порог для более быстрого отклика, но с проверкой качества
        if best_score > 0.5 and self.is_good_chord_match(chroma, best_match):  # Повышен порог до 0.5
            return best_match, best_score  # Возвращаем результат

        return None, best_score  # Возвращаем пустой результат если не прошли порог

    def is_good_chord_match(self, chroma, chord):
        """Проверяет качество совпадения аккорда"""
        if chord not in CHORD_TEMPLATES:  # Если аккорда нет в шаблонах
            return False  # Невалидный аккорд

        template = CHORD_TEMPLATES[chord]  # Получаем шаблон
        score = np.dot(chroma, template)  # Вычисляем сходство

        # Дополнительные проверки качества
        significant_peaks = np.sum(chroma > 0.3)  # Считаем пики выше порога 0.3
        if significant_peaks < 2:  # Должно быть хотя бы 2 заметных пика
            return False  # Недостаточно пиков

        return True  # Хорошее совпадение


class GuitarTuner:
    """Класс гитарного тюнера для настройки струн"""

    def __init__(self):
        """Инициализация тюнера"""
        self.CHUNK = 4096  # Размер аудио блока (сэмплы)
        self.RATE = 44100  # Частота дискретизации (Гц)
        self.audio = pyaudio.PyAudio()  # Создаем экземпляр PyAudio
        self.stream = None  # Аудио поток
        self.is_listening = False  # Флаг прослушивания
        self.current_frequency = 0.0  # Текущая частота
        self.current_note = "--"  # Текущая нота
        self.cents_diff = 0.0  # Разница в центах (точность настройки)
        self.buffer = deque(maxlen=5)  # Буфер для сглаживания частот
        self.target_string = None  # Целевая струна для ручного режима
        self.silence_threshold = 0.01  # Порог тишины для тюнера

    def set_target_string(self, string_note):
        """Установить целевую струну для ручного режима"""
        if string_note in STRING_FREQUENCIES:  # Проверяем валидность струны
            self.target_string = string_note  # Устанавливаем целевую струну
            return True  # Успешно
        return False  # Невалидная струна

    def start_listening(self):
        """Запуск прослушивания для тюнера"""
        try:
            if self.stream is None:  # Если поток еще не создан
                self.stream = self.audio.open(  # Создаем аудио поток
                    format=pyaudio.paInt16,  # 16-битный целочисленный формат
                    channels=1,  # Моно канал
                    rate=self.RATE,  # Частота дискретизации
                    input=True,  # Входной поток
                    frames_per_buffer=self.CHUNK  # Размер блока
                )
            self.is_listening = True  # Устанавливаем флаг прослушивания
            threading.Thread(target=self._listen_loop, daemon=True).start()  # Запускаем поток прослушивания
            return True  # Успешный запуск
        except Exception as e:
            print(f"Microphone error: {e}")  # Логируем ошибку
            return False  # Ошибка запуска

    def stop_listening(self):
        """Остановка прослушивания"""
        self.is_listening = False  # Сбрасываем флаг прослушивания
        if self.stream:  # Если поток существует
            self.stream.stop_stream()  # Останавливаем поток
            self.stream.close()  # Закрываем поток
            self.stream = None  # Обнуляем ссылку

    def is_silence(self, data):
        """Проверяет, является ли аудио тишиной"""
        audio_data = np.frombuffer(data, dtype=np.int16).astype(np.float32)  # Конвертируем в float
        rms = np.sqrt(np.mean(audio_data ** 2))  # Вычисляем RMS
        return rms < self.silence_threshold  # Проверяем порог

    def _listen_loop(self):
        """Основной цикл прослушивания и анализа аудио"""
        while self.is_listening:  # Пока слушаем
            try:
                data = self.stream.read(self.CHUNK, exception_on_overflow=False)  # Читаем аудио данные

                # Проверяем на тишину
                if self.is_silence(data):  # Если тишина
                    self.current_frequency = 0.0  # Сбрасываем частоту
                    self.current_note = "--"  # Сбрасываем ноту
                    self.cents_diff = 0.0  # Сбрасываем разницу
                    continue  # Пропускаем итерацию

                frequency = self._calculate_frequency_improved(data)  # Вычисляем частоту

                if frequency > 0:  # Если частота валидная
                    self.buffer.append(frequency)  # Добавляем в буфер

                    # Используем скользящее среднее для стабильности
                    if len(self.buffer) >= 3:  # Если достаточно данных в буфере
                        sorted_buffer = sorted(self.buffer)  # Сортируем
                        mid = len(sorted_buffer) // 2  # Находим середину
                        # Берем медиану из центральных значений
                        self.current_frequency = float(np.mean(sorted_buffer[mid - 1:mid + 2]))
                        self._analyze_note()  # Анализируем ноту
            except Exception as e:
                print(f"Error: {e}")  # Логируем ошибку
                time.sleep(0.1)  # Небольшая задержка при ошибке

    def _calculate_frequency_improved(self, data):
        """Улучшенный расчет частоты с использованием FFT"""
        try:
            # Конвертируем в numpy array
            audio_data = np.frombuffer(data, dtype=np.int16).astype(np.float32)

            # Проверяем громкость
            rms = np.sqrt(np.mean(audio_data ** 2))  # Вычисляем RMS
            if rms < 0.005:  # Порог громкости
                return 0.0  # Слишком тихо

            # Усиливаем сигнал для лучшего обнаружения
            audio_data = audio_data * 2.0

            # Нормализуем данные
            if np.max(np.abs(audio_data)) > 0:  # Проверяем деление на ноль
                audio_data = audio_data / np.max(np.abs(audio_data))  # Нормализуем

            # Применяем окно Ханна для уменьшения утечки спектра
            window = np.hanning(len(audio_data))  # Создаем окно Ханна
            audio_data = audio_data * window  # Применяем окно

            # Вычисляем FFT (Быстрое Преобразование Фурье)
            fft = np.fft.rfft(audio_data)  # Вычисляем FFT
            frequencies = np.fft.rfftfreq(len(audio_data), 1.0 / self.RATE)  # Частоты
            magnitudes = np.abs(fft)  # Амплитуды

            # РАСШИРЯЕМ диапазон для всех струн: 80-400 Hz
            min_freq, max_freq = 80, 400  # Минимальная и максимальная частота
            mask = (frequencies >= min_freq) & (frequencies <= max_freq)  # Маска для диапазона
            valid_frequencies = frequencies[mask]  # Частоты в диапазоне
            valid_magnitudes = magnitudes[mask]  # Амплитуды в диапазоне

            if len(valid_magnitudes) == 0:  # Если нет данных в диапазоне
                return 0.0  # Возвращаем 0

            # Находим основной пик
            peak_index = np.argmax(valid_magnitudes)  # Индекс максимальной амплитуды
            peak_frequency = valid_frequencies[peak_index]  # Частота пика
            peak_magnitude = valid_magnitudes[peak_index]  # Амплитуда пика

            # Снижаем порог амплитуды для лучшего обнаружения
            amplitude_threshold = 0.02  # Порог амплитуды
            if peak_magnitude < np.max(magnitudes) * amplitude_threshold:  # Проверяем порог
                return 0.0  # Слишком слабый пик

            # Уточняем частоту методом параболической интерполяции
            if peak_index > 0 and peak_index < len(valid_magnitudes) - 1:  # Если пик не на границе
                alpha = valid_magnitudes[peak_index - 1]  # Амплитуда слева
                beta = valid_magnitudes[peak_index]  # Амплитуда пика
                gamma = valid_magnitudes[peak_index + 1]  # Амплитуда справа

                # Избегаем деления на ноль
                denominator = (alpha - 2 * beta + gamma)  # Знаменатель
                if abs(denominator) > 1e-10:  # Если не близко к нулю
                    p = 0.5 * (alpha - gamma) / denominator  # Параметр интерполяции
                    refined_frequency = peak_frequency + p * (
                                valid_frequencies[1] - valid_frequencies[0])  # Уточненная частота
                else:
                    refined_frequency = peak_frequency  # Используем исходную частоту

                return float(refined_frequency)  # Возвращаем уточненную частоту

            return float(peak_frequency)  # Возвращаем исходную частоту

        except Exception as e:
            print(f"FFT calculation error: {e}")  # Логируем ошибку
            return 0.0  # Возвращаем 0 при ошибке

    def _analyze_note(self):
        """Анализирует текущую ноту на основе частоты"""
        if self.current_frequency <= 0:  # Если частота невалидная
            self.current_note = "--"  # Сбрасываем ноту
            self.cents_diff = 0.0  # Сбрасываем разницу
            return

        if self.target_string:  # Если выбран ручной режим
            target_freq = STRING_FREQUENCIES[self.target_string]  # Получаем целевую частоту
            if target_freq > 0:  # Если частота валидная
                # Вычисляем разницу в центах
                self.cents_diff = 1200 * math.log2(self.current_frequency / target_freq)
                self.current_note = self.target_string  # Устанавливаем текущую ноту
            else:
                self.cents_diff = 0.0  # Сбрасываем разницу
                self.current_note = "--"  # Сбрасываем ноту
        else:
            # Авто режим - улучшенный поиск ближайшей струны
            closest_note = ""  # Ближайшая нота
            min_diff = float('inf')  # Минимальная разница

            for note, target_freq in STRING_FREQUENCIES.items():  # Для каждой струны
                if target_freq <= 0:  # Пропускаем невалидные частоты
                    continue

                # Вычисляем разницу в процентах
                freq_ratio = self.current_frequency / target_freq  # Отношение частот
                percentage_diff = abs(freq_ratio - 1) * 100  # Разница в процентах

                tolerance_percent = 25  # Устанавливаем допуск в 25% для всех струн

                if percentage_diff < tolerance_percent and percentage_diff < min_diff:  # Если в пределах допуска и лучше предыдущего
                    min_diff = percentage_diff  # Обновляем минимальную разницу
                    closest_note = note  # Обновляем ближайшую ноту
                    # Вычисляем центы для найденной ноты
                    self.cents_diff = 1200 * math.log2(freq_ratio)

            if closest_note:  # Если нашли подходящую ноту
                self.current_note = closest_note  # Устанавливаем текущую ноту
            else:
                self.current_note = "--"  # Сбрасываем ноту
                self.cents_diff = 0.0  # Сбрасываем разницу

    def get_tuning_instruction(self):
        """Возвращает инструкцию по настройке"""
        if abs(self.cents_diff) < 10:  # Если разница меньше 10 центов
            return "Идеально настроено!"  # Идеально
        elif self.cents_diff < -5:  # Если ниже целевой
            return "Подтяните струну"  # Нужно подтянуть
        elif self.cents_diff > 5:  # Если выше целевой
            return "Ослабьте струну"  # Нужно ослабить
        else:
            return "Почти настроено"  # Близко к цели

    def get_tuning_direction(self):
        """Возвращает направление настройки"""
        if abs(self.cents_diff) < 10:  # Если настроено
            return "tuned"  # Настроено
        elif self.cents_diff < -5:  # Если ниже
            return "too_low"  # Слишком низко
        elif self.cents_diff > 5:  # Если выше
            return "too_high"  # Слишком высоко
        else:
            return "tuned"  # Настроено

    def get_current_data(self):
        """Возвращает текущие данные тюнера"""
        data = {
            'frequency': float(round(self.current_frequency, 1)),  # Частота с округлением
            'note': str(self.current_note),  # Текущая нота
            'cents_diff': float(round(self.cents_diff, 1)),  # Разница в центах
            'is_tuned': bool(abs(self.cents_diff) < 10),  # Флаг настройки
            'tuning_instruction': str(self.get_tuning_instruction()),  # Инструкция
            'tuning_direction': str(self.get_tuning_direction()),  # Направление
            'mode': 'manual' if self.target_string else 'auto'  # Режим работы
        }

        return data  # Возвращаем данные


class ChordGame:
    """Класс игры для тренировки аккордов"""

    def __init__(self):
        """Инициализация игры"""
        self.is_playing = False  # Флаг активности игры
        self.current_sequence = []  # Текущая последовательность аккордов
        self.current_chord_index = 0  # Текущий индекс аккорда в последовательности
        self.start_time = 0  # Время начала игры
        self.game_mode = 'beginner'  # Уровень сложности игры
        self.chord_recognizer = FastChordRecognizer()  # Распознаватель аккордов

    def get_chords_by_difficulty_level(self, mode):
        """Получить аккорды для уровня сложности из БД"""
        try:
            if mode == 'beginner':  # Легкий уровень
                chords_data = chords_db.get_chords_by_difficulty(1)  # Только сложность 1
            elif mode == 'intermediate':  # Средний уровень
                chords_data = chords_db.get_chords_by_difficulties([1, 2])  # Сложность 1 и 2
            elif mode == 'advanced':  # Сложный уровень
                chords_data = chords_db.get_chords_by_category('barre')  # Только баррэ
                if not chords_data:  # Если нет баррэ в БД
                    chords_data = chords_db.get_chords_by_difficulty(3)  # Используем сложность 3
            elif mode == 'pro':  # Продвинутый уровень
                chords_data = chords_db.get_all_chords()  # ВСЕ аккорды
            else:  # По умолчанию
                chords_data = chords_db.get_chords_by_difficulty(1)  # Легкие аккорды

            # Извлекаем только названия аккордов
            chord_names = [chord[0] for chord in chords_data]  # Первый элемент кортежа - название

            # Убираем дубликаты и возвращаем
            return list(dict.fromkeys(chord_names))  # Уникальные названия

        except Exception as e:
            print(f"Error getting chords from DB: {e}")  # Логируем ошибку
            # Fallback на статические аккорды если БД недоступна
            fallback_chords = {
                'beginner': ['C', 'G', 'D', 'Am', 'Em'],  # Легкие аккорды
                'intermediate': ['C', 'G', 'D', 'Em', 'Am', 'C7', 'G7', 'D7', 'A7', 'F'],  # Легкие + средние
                'advanced': ['B', 'Bm', 'Cm', 'Fm', 'Gm', 'F#'],  # Сложные баррэ
                'pro': ['C', 'G', 'D', 'Am', 'Em', 'F', 'A', 'E', 'B', 'Bm', 'Cm',
                        'Dm', 'Fm', 'Gm', 'C7', 'G7', 'D7', 'A7', 'E7', 'F#']  # Все аккорды
            }
            return fallback_chords.get(mode, fallback_chords['beginner'])  # Возвращаем fallback

        except Exception as e:
            print(f"Error getting chords from DB: {e}")  # Логируем ошибку
            # Fallback на статические аккорды с баррэ
            fallback_chords = {
                'beginner': ['C', 'G', 'D', 'Am', 'Em'],  # Легкие
                'intermediate': ['C', 'G', 'D', 'Em', 'Am', 'C7', 'G7', 'D7', 'A7', 'F'],  # Легкие + септаккорды
                'advanced': ['B', 'Bm', 'Cm', 'Fm', 'Gm', 'F#']  # Все баррэ аккорды
            }
            return fallback_chords.get(mode, fallback_chords['beginner'])  # Возвращаем fallback

    def start_game(self, mode='beginner'):
        """Запуск игры с аккордами из БД"""
        try:
            # Получаем аккорды из БД для выбранного уровня
            available_chords = self.get_chords_by_difficulty_level(mode)  # Доступные аккорды

            if not available_chords:  # Если нет доступных аккордов
                print(f"❌ Нет доступных аккордов для уровня: {mode}")  # Логируем
                return {'status': 'error', 'message': 'No chords found for this level'}  # Возвращаем ошибку

            print(f"Запуск игры уровня '{mode}'")  # Логируем запуск
            print(f"Доступно аккордов: {len(available_chords)}")  # Количество аккордов
            print(f"Аккорды: {available_chords}")  # Список аккордов

            # Создаем случайную последовательность
            sequence_length = self.get_sequence_length(mode)  # Длина последовательности
            self.current_sequence = self.generate_random_sequence(available_chords, sequence_length)  # Генерируем

            if not self.current_sequence:  # Если не удалось сгенерировать
                return {'status': 'error', 'message': 'Failed to generate chord sequence'}  # Ошибка

            self.is_playing = True  # Устанавливаем флаг игры
            self.current_chord_index = 0  # Сбрасываем индекс
            self.start_time = time.time()  # Запоминаем время начала
            self.game_mode = mode  # Сохраняем уровень сложности

            # Устанавливаем последовательность для быстрого распознавания
            self.chord_recognizer.set_game_sequence(self.current_sequence)  # Передаем последовательность

            # Запускаем распознавание аккордов
            self.chord_recognizer.start_listening()  # Запускаем прослушивание

            return {
                'status': 'started',  # Статус запуска
                'first_chord': self.current_sequence[0],  # Первый аккорд
                'sequence': self.current_sequence,  # Вся последовательность
                'mode': mode,  # Уровень сложности
                'total_chords': len(available_chords),  # Всего доступно аккордов
                'sequence_length': sequence_length  # Длина последовательности
            }
        except Exception as e:
            print(f"Game start error: {e}")  # Логируем ошибку
            return {'status': 'error', 'message': str(e)}  # Возвращаем ошибку

    def get_sequence_length(self, mode):
        """Определяем длину последовательности в зависимости от уровня"""
        lengths = {
            'beginner': 5,  # 5 аккордов для новичков
            'intermediate': 6,  # 6 аккордов для среднего уровня
            'advanced': 7,  # 7 аккордов для сложного уровня
            'pro': 7  # 7 аккордов для продвинутого (но из ВСЕХ аккордов)
        }
        return lengths.get(mode, 5)  # По умолчанию 5

    def generate_random_sequence(self, available_chords, length):
        """Генерирует случайную последовательность аккордов"""
        if not available_chords:  # Если нет доступных аккордов
            print("Нет доступных аккордов для генерации последовательности")  # Логируем
            return []  # Возвращаем пустой список

        print(f"Генерация последовательности из {len(available_chords)} доступных аккордов")  # Логируем
        print(f"Доступные аккорды: {available_chords}")  # Логируем список

        if len(available_chords) <= length:  # Если доступных аккордов меньше или равно нужной длине
            random.shuffle(available_chords)  # Перемешиваем
            sequence = available_chords[:length]  # Берем сколько есть
            print(f"Используем все доступные аккорды: {sequence}")  # Логируем
            return sequence  # Возвращаем
        else:
            # Выбираем случайные уникальные аккорды
            sequence = random.sample(available_chords, length)  # Случайная выборка
            print(f"Случайная выборка: {sequence}")  # Логируем
            return sequence  # Возвращаем

    def check_chord_fast(self):
        """Быстрая проверка текущего аккорда"""
        if not self.is_playing or self.current_chord_index >= len(
                self.current_sequence):  # Если игра не активна или завершена
            return None  # Возвращаем None

        # Получаем текущий распознанный аккорд (быстрая версия)
        detected_chord, confidence = self.chord_recognizer.get_current_chord_fast()  # Распознаем

        if not detected_chord:  # Если аккорд не распознан
            return {
                'correct': False,  # Неправильно
                'detected': None,  # Не распознано
                'confidence': confidence,  # Уверенность
                'progress': f"{self.current_chord_index + 1}/{len(self.current_sequence)}"  # Прогресс
            }

        target_chord = self.current_sequence[self.current_chord_index]  # Целевой аккорд

        # Более либеральная проверка для скорости
        if detected_chord == target_chord and confidence > 0.5:  # Повышен порог до 0.5
            # Правильный аккорд
            self.current_chord_index += 1  # Переходим к следующему

            if self.current_chord_index < len(self.current_sequence):  # Если еще не конец
                return {
                    'correct': True,  # Правильно
                    'detected': detected_chord,  # Распознанный аккорд
                    'confidence': confidence,  # Уверенность
                    'next_chord': self.current_sequence[self.current_chord_index],  # Следующий аккорд
                    'progress': f"{self.current_chord_index + 1}/{len(self.current_sequence)}",  # Прогресс
                    'completed': False  # Игра не завершена
                }
            else:
                # Игра завершена
                self.is_playing = False  # Сбрасываем флаг игры
                elapsed_time = time.time() - self.start_time  # Вычисляем время
                self.chord_recognizer.stop_listening()  # Останавливаем прослушивание

                return {
                    'correct': True,  # Правильно
                    'detected': detected_chord,  # Распознанный аккорд
                    'confidence': confidence,  # Уверенность
                    'next_chord': None,  # Следующего нет
                    'progress': f"Завершено!",  # Прогресс
                    'completed': True,  # Игра завершена
                    'total_time': round(elapsed_time, 2),  # Общее время
                    'sequence': self.current_sequence  # Последовательность
                }
        else:
            # Неправильный аккорд или низкая уверенность
            return {
                'correct': False,  # Неправильно
                'detected': detected_chord,  # Распознанный аккорд
                'confidence': confidence,  # Уверенность
                'expected': target_chord,  # Ожидаемый аккорд
                'progress': f"{self.current_chord_index + 1}/{len(self.current_sequence)}"  # Прогресс
            }

    def stop_game(self):
        """Остановка игры"""
        self.is_playing = False  # Сбрасываем флаг игры
        self.current_sequence = []  # Очищаем последовательность
        self.current_chord_index = 0  # Сбрасываем индекс
        self.chord_recognizer.stop_listening()  # Останавливаем прослушивание
        return {'status': 'stopped'}  # Возвращаем статус

    def get_game_status(self):
        """Получить статус игры"""
        if not self.is_playing:  # Если игра не активна
            return {
                'is_playing': False,  # Не играем
                'current_chord': None,  # Нет текущего аккорда
                'progress': "0/0"  # Нет прогресса
            }

        return {
            'is_playing': True,  # Играем
            'current_chord': self.current_sequence[self.current_chord_index],  # Текущий аккорд
            'progress': f"{self.current_chord_index + 1}/{len(self.current_sequence)}",  # Прогресс
            'sequence': self.current_sequence  # Последовательность
        }


# Создаем глобальные экземпляры классов
tuner = GuitarTuner()  # Экземпляр тюнера
chord_game = ChordGame()  # Экземпляр игры


# Маршруты Flask
@app.route('/')
def index():
    """Главная страница приложения"""
    return render_template('index.html', string_names=STRING_NAMES)  # Рендерим шаблон с данными


@app.route('/start', methods=['POST'])
def start_tuner():
    """Запуск тюнера"""
    try:
        success = tuner.start_listening()  # Запускаем прослушивание
        return jsonify({'status': 'started' if success else 'error'})  # Возвращаем JSON ответ
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500  # Ошибка сервера


@app.route('/stop', methods=['POST'])
def stop_tuner():
    """Остановка тюнера"""
    try:
        tuner.stop_listening()  # Останавливаем прослушивание
        return jsonify({'status': 'stopped'})  # Возвращаем JSON ответ
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500  # Ошибка сервера


@app.route('/set_string/<string_note>', methods=['POST'])
def set_target_string(string_note):
    """Установка целевой струны для ручного режима"""
    try:
        success = tuner.set_target_string(string_note)  # Устанавливаем струну
        if success:  # Если успешно
            return jsonify({'status': 'success', 'string': string_note})  # Возвращаем успех
        else:
            return jsonify({'status': 'error', 'message': 'Invalid string'}), 400  # Ошибка клиента
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500  # Ошибка сервера


@app.route('/auto_mode', methods=['POST'])
def set_auto_mode():
    """Установка автоматического режима тюнера"""
    try:
        tuner.target_string = None  # Сбрасываем целевую струну
        return jsonify({'status': 'success', 'mode': 'auto'})  # Возвращаем успех
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500  # Ошибка сервера


@app.route('/status')
def get_status():
    """Получение текущего статуса тюнера"""
    try:
        data = tuner.get_current_data()  # Получаем данные тюнера
        return jsonify(data)  # Возвращаем JSON
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


# Маршруты для игры
@app.route('/api/game/start', methods=['POST'])
def start_game():
    """Запуск игры"""
    try:
        data = request.get_json()  # Получаем JSON данные из запроса
        mode = data.get('mode', 'beginner')  # Извлекаем режим или используем по умолчанию
        result = chord_game.start_game(mode)  # Запускаем игру

        return jsonify(result)  # Возвращаем результат
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/game/check_chord', methods=['POST'])
def check_chord():
    """Проверка текущего аккорда в игре"""
    try:
        if not chord_game.is_playing:  # Если игра не запущена
            return jsonify({'error': 'Game not started'}), 400  # Ошибка клиента

        result = chord_game.check_chord_fast()  # Используем быструю версию проверки
        return jsonify(result)  # Возвращаем результат

    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/game/stop', methods=['POST'])
def stop_game():
    """Остановка игры"""
    try:
        result = chord_game.stop_game()  # Останавливаем игру
        return jsonify(result)  # Возвращаем результат
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/game/status')
def game_status():
    """Получение статуса игры"""
    try:
        status = chord_game.get_game_status()  # Получаем статус
        return jsonify(status)  # Возвращаем JSON
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


# Маршруты для аккордов
@app.route('/api/chords')
def get_all_chords():
    """Получение всех аккордов из БД"""
    try:
        chords = chords_db.get_all_chords()  # Получаем все аккорды
        chords_list = []  # Список для преобразования
        for name, category, difficulty in chords:  # Для каждого аккорда
            chords_list.append({  # Добавляем словарь
                'name': name,  # Название
                'category': category,  # Категория
                'difficulty': difficulty  # Сложность
            })
        return jsonify({'chords': chords_list})  # Возвращаем JSON
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/chords/<category>')
def get_chords_by_category(category):
    """Получение аккордов по категории"""
    try:
        chords = chords_db.get_chords_by_category(category)  # Получаем по категории
        chords_list = []  # Список для преобразования
        for name, diagram, category, difficulty in chords:  # Для каждого аккорда
            chords_list.append({  # Добавляем словарь
                'name': name,  # Название
                'diagram': diagram,  # Диаграмма
                'category': category,  # Категория
                'difficulty': difficulty  # Сложность
            })
        return jsonify({'chords': chords_list})  # Возвращаем JSON
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/chords/search/<query>')
def search_chords(query):
    """Поиск аккордов по запросу"""
    try:
        chords = chords_db.search_chords(query)  # Ищем аккорды
        chords_list = []  # Список для преобразования
        for name, diagram, category, difficulty in chords:  # Для каждого аккорда
            chords_list.append({  # Добавляем словарь
                'name': name,  # Название
                'diagram': diagram,  # Диаграмма
                'category': category,  # Категория
                'difficulty': difficulty  # Сложность
            })
        return jsonify({'chords': chords_list})  # Возвращаем JSON
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


@app.route('/api/chords/stats')
def get_chords_stats():
    """Получить статистику по аккордам"""
    try:
        conn = sqlite3.connect(chords_db.db_path)  # Подключаемся к БД
        cursor = conn.cursor()  # Создаем курсор

        # Статистика по сложности
        cursor.execute("SELECT difficulty, COUNT(*) FROM chords GROUP BY difficulty ORDER BY difficulty")
        difficulty_stats = cursor.fetchall()  # Получаем результаты

        # Статистика по категориям
        cursor.execute("SELECT category, COUNT(*) FROM chords GROUP BY category ORDER BY category")
        category_stats = cursor.fetchall()  # Получаем результаты

        # Общее количество аккордов
        cursor.execute("SELECT COUNT(*) FROM chords")
        total_chords = cursor.fetchone()[0]  # Получаем количество

        conn.close()  # Закрываем соединение

        return jsonify({
            'difficulty_stats': [  # Статистика по сложности
                {'difficulty': diff, 'count': count} for diff, count in difficulty_stats
            ],
            'category_stats': [  # Статистика по категориям
                {'category': cat, 'count': count} for cat, count in category_stats
            ],
            'total_chords': total_chords  # Общее количество
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


# Маршрут для распознавания аккордов (отдельно от игры)
@app.route('/api/recognize_chord', methods=['POST'])
def recognize_chord():
    """Распознавание аккорда (отдельный endpoint)"""
    try:
        chord, confidence = chord_game.chord_recognizer.get_current_chord_fast()  # Распознаем
        return jsonify({
            'chord': chord,  # Аккорд
            'confidence': confidence,  # Уверенность
            'success': chord is not None  # Успешность
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500  # Ошибка сервера


if __name__ == '__main__':
    """Точка входа при запуске скрипта напрямую"""
    print("http://localhost:5000")  # URL для подключения
    app.run(debug=True, port=5000)  # Запуск Flask приложения в режиме отладки на порту 5000