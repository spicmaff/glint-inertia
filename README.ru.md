<p align="center">
  <picture>
    <source media="(max-width: 580px)" srcset="docs/ui/masthead-ru-mobile.jpg">
    <img src="docs/ui/masthead-ru.jpg" width="100%" alt="Glint Inertia · Студия молекулярной графики для PyMOL и WebGL 2">
  </picture>
</p>

<p align="center">
  <a href="downloads/Glint-Inertia.html?raw=true"><img src="docs/ui/studio-ru.svg" width="140" alt="Скачать студию (HTML)"></a>&nbsp;<a href="downloads/glint-inertia.zip?raw=true"><img src="docs/ui/pymol.svg" width="133" alt="Скачать плагин PyMOL (ZIP)"></a>
  <a href="docs/guide.ru.md"><img src="docs/ui/guide-ru.svg" width="110" alt="Руководство"></a>&nbsp;<a href="README.md" title="Switch to English"><img src="docs/ui/language-ru.svg" width="170" alt="English"></a>
</p>

**Glint Inertia** превращает белки и малые молекулы в иллюстрации с фактурой печатного оттиска и зацикленные анимации. Откройте структуру в браузере или передайте выделение из PyMOL. Выберите краски, настройте ракурс и запустите вращение.

На крупных планах проследите за контурами атомов. Когда молекула останавливается, краска и тонкие линии ещё долю секунды скользят по её поверхности. Так возникает эффект инерции.

https://github.com/user-attachments/assets/6e6e16ef-a401-4500-ac7c-bd51f69643b5

<p align="center">
  <strong>Form. Colour. Depth. Motion.</strong> &nbsp;·&nbsp; 15 с<br>
  GFP &nbsp;·&nbsp; Гемоглобин &nbsp;·&nbsp; Нуклеосома &nbsp;·&nbsp; GroEL<br>
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Скачать 1080p · 48 кадров/с</a> &emsp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 24 кадра/с</a>
</p>

## Четыре стиля, два масштаба

В каждом стиле показаны белок и малая молекула. **Glint** очерчивает каждый атом, **Riso** накладывает два слоя краски, **Raster** собирает тени из точек. В **Ribbon** видно, как лента миоглобина огибает оранжевый гем.

<p align="center">
  <a href="docs/guide.ru.md#подборка"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/ru/proteins-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/ru/proteins.jpg">
    <img width="100%" src="docs/prints/ru/proteins.webp" alt="Glint · GFP (1EMA), Riso · кальмодулин (1CLL), Raster · иммуноглобулин G2a (1IGT), Ribbon · миоглобин (1A6M).">
  </picture></a><br>
  <a href="downloads/Glint-Balance.html?raw=true"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/ru/molecules-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/ru/molecules.jpg">
    <img width="100%" src="docs/prints/ru/molecules.webp" alt="Glint · кофеин, Riso · объёмная модель ДМСО, Raster · аспирин, Ribbon · адамантан. Скачать сравнение восьми моделей.">
  </picture></a>
</p>

[**Кофеин в восьми вариантах**](downloads/Glint-Balance.html?raw=true) · Шаростержневые и пространственные модели вращаются синхронно. Переключайте палитры **Стиль**, **Баланс** и **CPK**, чтобы сравнить, как меняются цвета атомов.

## Быстрый старт

1. Скачайте [автономную студию](downloads/Glint-Inertia.html?raw=true) и откройте HTML в браузере с **WebGL 2**. Переключатель **EN / RU** находится вверху. Для работы с выделением из PyMOL [установите плагин](docs/guide.ru.md#быстрый-старт).
2. Откройте свой файл в формате PDB, MOL или SDF. В галерее уже есть [28 белков](examples/orbit/README.ru.md) и [16 малых молекул](examples/molecules/README.ru.md).
3. Поверните модель мышью. Чтобы увидеть инерцию, выберите **Поворот и пауза** и нажмите <kbd>Пробел</kbd>. Сохраните результат в **PNG** с прозрачным фоном или в виде зацикленного **GIF**.

[Управление](docs/guide.ru.md#в-редакторе) · [Настройки галереи](docs/guide.ru.md#подборка) · [Сборка и тесты](docs/guide.ru.md#сборка-и-тесты)
