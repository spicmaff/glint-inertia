<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/Glint-Inertia-dark.svg">
    <img src="docs/media/Glint-Inertia.svg" width="352" alt="Glint Inertia">
  </picture>
</p>

<p align="center">
  <strong>Студия молекулярной графики для браузера и PyMOL</strong>
</p>

<p align="center">
  <a href="downloads/Glint-Inertia.html?raw=true"><strong>Студия&nbsp;(HTML)</strong></a> &emsp;
  <a href="downloads/glint-inertia.zip?raw=true">Плагин&nbsp;PyMOL&nbsp;(ZIP)</a> &emsp;
  <a href="docs/guide.ru.md">Руководство</a> &emsp;
  <a href="README.md">English</a>
</p>

**Glint Inertia** превращает трёхмерные структуры в иллюстрации с фактурой печатного оттиска и зацикленные анимации. Выберите белок или малую молекулу, задайте цвета цепей или элементов, настройте ракурс и скорость вращения.

На крупных планах проследите за контурами атомов. Когда молекула останавливается, краска и тонкие линии ещё долю секунды скользят по её поверхности. Так возникает эффект инерции.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <strong>Form. Colour. Depth. Motion.</strong> &nbsp;·&nbsp; 15 с<br>
  GFP &nbsp;·&nbsp; Гемоглобин &nbsp;·&nbsp; Нуклеосома &nbsp;·&nbsp; GroEL<br>
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Скачать 1080p · 48 кадров/с</a> &emsp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 24 кадра/с</a>
</p>

## Четыре стиля, два масштаба

В каждом стиле показаны белок и малая молекула. **Glint** подчёркивает контуры отдельных атомов. **Riso** накладывает друг на друга две краски, **Raster** собирает тени из точек, а **Ribbon** показывает изгибы белковой цепи в виде ступенчатой ленты.

<p align="center">
  <a href="docs/guide.ru.md#подборка"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/proteins-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/proteins.jpg">
    <img width="100%" src="docs/prints/proteins.webp" alt="Glint · GFP (1EMA), Riso · кальмодулин (1CLL), Raster · иммуноглобулин G2a (1IGT), Ribbon · миоглобин (1A6M).">
  </picture></a><br>
  <a href="downloads/Glint-Balance.html?raw=true"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/molecules-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/molecules.jpg">
    <img width="100%" src="docs/prints/molecules.webp" alt="Glint · кофеин, Riso · объёмная модель ДМСО, Raster · аспирин, Ribbon · адамантан. Скачать сравнение восьми моделей.">
  </picture></a>
</p>

В [сравнении восьми моделей кофеина](downloads/Glint-Balance.html?raw=true) шаростержневые и пространственные модели вращаются синхронно во всех четырёх стилях. Переключайте **Стиль**, **Баланс** и **CPK**, чтобы сравнить, как каждая палитра выделяет химические элементы.

## Быстрый старт

1. Скачайте [автономную студию](downloads/Glint-Inertia.html?raw=true) и откройте HTML в браузере с **WebGL 2**. Для работы с выделением из PyMOL [установите плагин](docs/guide.ru.md#быстрый-старт).
2. Откройте свой файл в формате PDB, MOL или SDF. В галерее уже есть [28 белков](examples/orbit/README.md) и [16 малых молекул](examples/molecules/README.md).
3. Поверните модель мышью. Чтобы увидеть инерцию, выберите **Turn & stop** и нажмите <kbd>Пробел</kbd>. Сохраните результат в **PNG** с прозрачным фоном или в виде зацикленного **GIF**.

[Управление](docs/guide.ru.md#в-редакторе) · [Настройки галереи](docs/guide.ru.md#подборка) · [Сборка и тесты](docs/guide.ru.md#сборка-и-тесты)
