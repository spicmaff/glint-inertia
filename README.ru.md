<p align="center">
  <a href="#form-colour-depth-motion"><img src="docs/cover.jpg" width="100%" alt="Glint Inertia · GFP крупным планом. Перейти к видео, 15 секунд."></a>
</p>

<p align="center">
  <strong>Создавайте анимации из выделения в PyMOL или файла PDB.</strong><br>
  Настройте цвет, контуры и движение. Сохраните прозрачный PNG или зацикленный GIF.
</p>

<p align="center">
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/glint-inertia.zip"><img src="docs/plugin.svg" width="37%" alt="Скачать плагин для PyMOL в ZIP"></a>
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/Glint-Inertia.html"><img src="docs/demo.svg" width="37%" alt="Скачать автономную демоверсию с GFP в HTML"></a>
  <a href="README.md"><img src="docs/en.svg" width="21%" alt="English guide"></a>
</p>

<p align="center">
  <a href="examples/gfp.json"><img width="49%" src="docs/gallery/gfp.gif" alt="01 · GFP, 1EMA. Три цветовые полосы. Открыть стиль Glint Pixel."></a>
  <a href="examples/hemoglobin.json"><img width="49%" src="docs/gallery/hemoglobin.gif" alt="02 · Гемоглобин, 2HHB. Четыре цепи при равномерном вращении. Открыть стиль Indigo."></a><br>
  <a href="examples/nucleosome.json"><img width="49%" src="docs/gallery/nucleosome.gif" alt="03 · Нуклеосома, 1KX5. ДНК вокруг голубого ядра из гистонов. Открыть стиль Copper."></a>
  <a href="examples/groel.json"><img width="49%" src="docs/gallery/groel.gif" alt="04 · GroEL, 1AON. Кольцо из семи субъединиц. Открыть стиль Sea glass."></a>
</p>

<p align="center">
  <em>Нажмите на иллюстрацию, чтобы открыть файл стиля.</em><br>
  <a href="#form-colour-depth-motion">Смотреть ролик</a> &nbsp; · &nbsp; <a href="#быстрый-старт">Быстрый старт</a> &nbsp; · &nbsp; <a href="#в-редакторе">Управление</a>
</p>

<details>
<summary><strong>Как повторить четыре рендера</strong></summary>

Откройте стиль по ссылке на иллюстрации и скачайте JSON кнопкой **Download raw file** на GitHub. Загрузите соответствующую структуру в редактор и выберите **Load style**. В JSON записаны палитра, параметры отрисовки и длина цикла. Ракурс и движение задаются отдельно.

| Стиль | Структура и выделение | Ракурс и движение |
| --- | --- | --- |
| 01 · [Glint Pixel](examples/gfp.json) | GFP · [1EMA](https://www.rcsb.org/structure/1EMA) · [Файл PDB](examples/1ema.pdb) | Исходный ракурс демоверсии, 105% · Turn & stop |
| 02 · [Indigo](examples/hemoglobin.json) | Гемоглобин · [2HHB](https://www.rcsb.org/structure/2HHB) · `all` | Выровнять комплекс и слегка наклонить, 109% · Steady orbit |
| 03 · [Copper](examples/nucleosome.json) | Нуклеосома · [1KX5](https://www.rcsb.org/structure/1KX5) · `polymer.nucleic or (polymer.protein and resi 30-120)` | Развернуть витком ДНК к зрителю и слегка наклонить вниз, 109% · Turn & stop |
| 04 · [Sea glass](examples/groel.json) | GroEL · [1AON](https://www.rcsb.org/structure/1AON) · `chain H+I+J+K+L+M+N and polymer.protein` | Поставить ось кольца вертикально и наклонить кольцо отверстием к зрителю, 105% · Steady orbit |

В нуклеосоме оставлены ДНК и остатки 30–120 гистонов. Из комплекса GroEL/GroES выделено одно кольцо GroEL. Координаты атомов при вращении фиксированы. Каждый цикл длится шесть секунд. Подписи и образцы цветов добавлены при оформлении галереи.

</details>

## Form. Colour. Depth. Motion.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/docs/media/Glint-Inertia.mp4"><strong>Скачать Full HD</strong></a> &nbsp; 1080p · 48 fps · 22,4 МБ<br>
  <a href="https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/docs/media/Glint-Inertia-Web.mp4">Лёгкая версия</a> &nbsp; 720p · 24 fps · 9,3 МБ
</p>

## Быстрый старт

**Открыть GFP в браузере**<br>
Скачайте [автономную HTML-версию](https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/Glint-Inertia.html) и откройте её локально. Нажмите **Пробел**, чтобы запустить вращение. Кнопка **Open PDB** загружает другой файл PDB. Файлы mmCIF открывайте через PyMOL.

**Установить плагин в PyMOL**

1. Скачайте [ZIP с плагином](https://github.com/spicmaff/glint-inertia/raw/refs/heads/main/downloads/glint-inertia.zip). Оставьте архив запакованным.
2. Выберите **Plugin → Plugin Manager → Install new plugin → Choose file** и укажите ZIP. Если пункт меню не появился, перезапустите PyMOL.
3. Загрузите структуру, выставьте ракурс и откройте **Plugin → Glint Inertia**. Выберите объект или введите выражение для выделения атомов, например `chain A`. Редактор откроется в браузере.

Обе версии работают локально в браузере с **WebGL 2**. Плагину нужен PyMOL с Python 3 и интерфейсом Qt.

## Riso и Raster

[![GFP целиком. Слева синий и розовый растр, справа чёрные точки на жёлтой бумаге](docs/finishes.jpg)](downloads/Glint-360.html)

У плагина, [автономного редактора](downloads/Glint-Inertia.html) и [страницы сравнения](downloads/Glint-360.html) один интерфейс. Первые два открываются в режиме **Glint**. Страница сравнения сразу показывает **Riso + Raster**. На GitHub нажмите **Download raw file** и откройте сохранённый HTML в браузере с WebGL 2.

В списке сверху выберите свою структуру или один из [28 белков галереи](examples/orbit/README.md). Стрелки переключают примеры. После **Open PDB** исходная сцена остаётся в списке. В меню плагина PyMOL есть пункт **Gallery · 28 proteins** для запуска без выделения.

| Настройка | Действие |
| --- | --- |
| **View** | **Single** показывает один режим. В **Riso + Raster** оба изображения вращаются синхронно. Нажмите на заголовок нужной стороны для редактирования. **ML off / on** сравнивает один режим с нейросетевой коррекцией освещения и без неё. |
| **Glint**, **+ Riso**, **+ Raster** | Каждый режим сохраняет свои цвета при смене белка. По умолчанию остаются исходная палитра Glint, индиго и розовый в Riso, тёмный растр на жёлтом в Raster. |
| **Style** | В списке **Appearance → Style** есть 36 готовых стилей. Номера 01–12 включают Riso, 13–24 — Raster, 25–36 — Glint. При переключении сохраняются ракурс, движение и фильтры атомов. В режиме **Riso + Raster** у каждой стороны свой стиль. После ручной правки появляется **Custom**. |
| **Palette** | Шесть готовых палитр. Первые три образца задают пигменты, остальные меняют контур, фольгу и бумагу. В **Transitions & light** настраиваются три переходных цвета, тени и блики. **Auto** возвращает автоматический подбор переходов. |
| Краски и фон | У Riso меняются обе краски, у Raster — цвет точек и освещённой бумаги. **Stock** задаёт бумагу под красками. **Background** меняет фон за белком. **Auto background** возвращает смешивание с бумагой. В Raster можно перекрасить круг. Для ровного фона снимите **Circle** и **Paper grain**. |
| **Highlights** в Raster | **Paper** уменьшает точки на свету, **Matte** убирает блик, **Gloss** добавляет отражение. |
| **Save style / Load style** | Все три палитры сохраняются в одном JSON. Из старого стиля каждый режим получает свою копию палитры. **Reset colours** сбрасывает цвета выбранного режима, **Reset all** возвращает исходные настройки всех трёх. При сравнении экспортируется выбранный режим. |

Чтобы повторить вид из атласа, выберите белок в галерее и примените стиль. У структур из PDB и PyMOL вместо групп галереи используются полосы по последовательности. Все 36 стилей доступны и в компактном HTML без галереи.

**Use gallery settings** восстанавливает палитру выбранного режима и подбирает детализацию по числу атомов. В Riso и Raster **ML lighting** локально корректирует яркость по карте глубины и силуэта размером 48 × 48. Цвета, растр и движение задаются алгоритмами рендера. [Модель, обучение и проверка](training/README.md)

## В редакторе

<img src="docs/studio.png" width="100%" alt="GFP в палитре Indigo при увеличении 690%. Справа открыты настройки пиксельного растра, полых квадратов и инерции.">

**Проследите за контуром в момент остановки.** При увеличении видно, как фрагмент линии распадается на два, три, пять или шесть полых квадратов. Они расходятся по поверхности атома и снова собираются в линию. Первым останавливается растр, за ним пигмент и тонкие линии.

Инерция реагирует на **ускорение**. При равномерном вращении новые импульсы не возникают. Все четыре отклика затухают за 320 мс. При нулевом значении **Inertia → Response** остаётся базовый стиль Glint Pixel.

| Действие | Управление |
| --- | --- |
| Выбрать ракурс | Перетаскивание вращает молекулу, с Shift сдвигает её. Колёсико меняет масштаб. Двойной щелчок возвращает исходный вид. |
| Перекрасить цепь | Выберите **Colour by → Chains**, укажите цепь и измените её цвет. **Clear** сбрасывает ручную окраску. |
| Сравнить движение | **Turn & stop** вращает структуру с двумя остановками, **Steady orbit** вращает равномерно, **Shift & stop** сдвигает туда и обратно. **Пробел** запускает и останавливает анимацию. |
| Перенести оформление | **Save style** сохраняет настройки в JSON. **Load style** применяет их к текущей структуре. |
| Экспортировать | **PNG** до 4096 пикселей с возможностью включить прозрачный фон. **GIF** от 320 до 800 пикселей с частотой 12, 20 или 25 кадров в секунду и непрозрачным фоном. |

<details>
<summary><strong>Палитра, рисунок и инерция</strong></summary>

- В **Colour by** доступны полосы по последовательности, пятна в пространстве, цепи, группы элементов, один пигмент и цвета PyMOL. Для замены цвета PyMOL выберите его в списке и укажите новый оттенок. У примеров галереи есть готовые группы окраски. Названия цепей и исходные цвета PyMOL доступны только при наличии соответствующих данных.
- **Print** регулирует радиусы атомов, толщину контура, тонкие линии, рельеф, контраст и смешивание пигментов. Для однородного оттенка выберите один пигмент и установите **Pigment** на ноль.
- **Pixel & squares** задаёт размер ячейки, силу пикселизации, плотность и размер полых квадратов. При расчёте растра шейдер проверяет, какому атому принадлежит пиксель.
- **Inertia** меняет общий отклик, задержку растра, локальное сжатие, задержки пигмента и тонких линий, длину цикла от 4 до 18 секунд.
- **Structure** управляет видимостью воды, водорода, лигандов и ионов. Вода и водород по умолчанию скрыты, если в выделении есть другие атомы. Фильтр лигандов сохраняет ряд модифицированных остатков, включая CRO и MSE.

</details>

<details>
<summary><strong>Команды PyMOL и данные сцены</strong></summary>

После загрузки структуры выполните одну из команд.

```pml
glint
glint chain A
glint (chain A or chain B) and polymer.protein
glint all, 1, my-print.html, 0
```

Аргументы по порядку задают выделение (по умолчанию `enabled`), состояние (`-1` для текущего), имя нового HTML и запуск браузера (1 или 0). Последняя команда сохраняет первое состояние в отдельный файл без запуска браузера. Имя файла должно быть свободным. Пятый аргумент управляет включением галереи. Команда `glint all, 1, compact.html, 0, 0` сохранит компактную сцену без примеров.

Передаётся одно состояние и текущая ориентация. Масштаб подбирается заново. Исходная сцена PyMOL остаётся без изменений. Для обновления снимка повторите команду.

**HTML содержит координаты и цвета атомов.** Временная сцена удаляется при штатном выходе из PyMOL. Явно сохранённая сцена остаётся на диске. Файл стиля может содержать имена объектов и цепей. В PNG и GIF нет таблицы координат.

</details>

<details>
<summary><strong>Ограничения и точность</strong></summary>

Лимит составляет 200 000 атомов до фильтрации. При загрузке PDB через браузер берётся первая модель. Для альтернативных положений приоритет у пустой метки, затем у A. Для более точного выбора используйте выделение PyMOL. Скорость отрисовки зависит от видеокарты, масштаба и перекрытия атомов.

Цветовые полосы, пятна и квадраты служат для иллюстрации. Радиусы атомов приблизительны. Версия WebGL использует аналитические сферы и рассчитывает рельеф в экранных координатах. Освещение и расположение орнамента немного отличаются от исходного рендера.

</details>

<details>
<summary><strong>Сборка и тестирование</strong></summary>

Для сборки достаточно стандартной библиотеки Python 3.9+. Если PyMOL доступен для импорта, тесты Python проверяют интеграцию. Для JavaScript нужен Node 18+.

```sh
python3 build.py
python3 -m unittest discover -s tests -v
node tests/core.cjs
node tests/finishes.cjs
```

Для проверки WebGL 2 после сборки выполните `python3 tests/browser.py /путь/к/chrome`. Скрипт запускает браузер с временным профилем и сравнивает пиксели.

Результат сборки появится в папке `dist/`. Команда `python3 build.py --publish-files` обновит все три файла в `downloads/`.

</details>

---

<p align="center">
  <a href="docs/media/Glint-Inertia.svg">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/media/Glint-Inertia-dark.svg">
      <img src="docs/media/Glint-Inertia.svg" width="284" alt="Glint Inertia">
    </picture>
  </a>
</p>

<p align="center">
  Логотип &nbsp; <a href="docs/media/Glint-Inertia.svg">SVG</a> · <a href="docs/media/Glint-Inertia.png">PNG</a> &nbsp; · &nbsp; <a href="README.md">English</a> &nbsp; · &nbsp; <a href="https://pymolwiki.org/index.php/PluginArchitecture">Плагины PyMOL</a><br>
  Protein Data Bank &nbsp; <a href="https://www.rcsb.org/structure/1EMA">1EMA</a> · <a href="https://www.rcsb.org/structure/2HHB">2HHB</a> · <a href="https://www.rcsb.org/structure/1KX5">1KX5</a> · <a href="https://www.rcsb.org/structure/1AON">1AON</a>
</p>
