<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?lang=ru"><picture>
    <source media="(max-width: 580px)" srcset="docs/ui/masthead-ru-mobile.jpg">
    <img src="docs/ui/masthead-ru.jpg" width="100%" alt="Glint Inertia · Молекулярная графика · PyMOL и WebGL 2">
  </picture></a>
</p>

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/studio/?lang=ru"><img src="docs/ui/studio-ru.svg" width="140" alt="Открыть студию"></a>&nbsp;<a href="downloads/glint-inertia.zip?raw=true"><img src="docs/ui/pymol.svg" width="133" alt="Скачать плагин PyMOL (ZIP)"></a>
  <a href="docs/guide.ru.md"><img src="docs/ui/guide-ru.svg" width="110" alt="Руководство"></a>&nbsp;<a href="README.md" title="Switch to English"><img src="docs/ui/language-ru.svg" width="170" alt="English"></a>
</p>

**Glint Inertia** рисует белки и малые молекулы в браузере. Для иллюстрации можно взять целую структуру из PDB или выделить в PyMOL одну цепь. Редактор сохраняет отдельные кадры в PNG, а вращение модели — в GIF.

Когда модель останавливается, краска и тонкие линии ещё долю секунды скользят по поверхности атомов. Линии замирают чуть позже краски. Сами атомы остаются на своих местах.

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=ru"><picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/Five-renderers.jpg">
    <img width="100%" src="docs/media/Five-renderers.webp" alt="GFP и кофеин в Glint, ещё четыре пары в Riso, Raster, Ribbon и «Темпере», затем пролёт сквозь кольцо GroEL.">
  </picture></a>
</p>

<p align="center">
  <a href="https://spicmaff.github.io/glint-inertia/?demo=1&amp;lang=ru"><strong>Смотреть со звуком · 20 с</strong></a> &emsp;
  <a href="docs/media/Glint-Inertia.mp4?raw=true">Скачать 1080p · 60 кадров/с</a> &ensp;
  <a href="docs/media/Glint-Inertia-Web.mp4?raw=true">720p · 60 кадров/с</a>
</p>

## Белки и малые молекулы

<p align="center">
  <a href="docs/guide.ru.md#подборка"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/ru/proteins-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/ru/proteins.jpg">
    <img width="100%" src="docs/prints/ru/proteins.webp" alt="Glint · GFP (1EMA), Riso · кальмодулин (1CLL), Raster · иммуноглобулин G2a (1IGT), Ribbon · миоглобин (1A6M), Темпера · крамбин (1CRN).">
  </picture></a><br>
  <a href="https://spicmaff.github.io/glint-inertia/studio/?scene=compare&amp;lang=ru"><picture>
    <source media="(max-width: 700px)" srcset="docs/prints/ru/molecules-mobile.jpg">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/prints/ru/molecules.jpg">
    <img width="100%" src="docs/prints/ru/molecules.webp" alt="Glint · кофеин, Riso · пространственная модель ДМСО, Raster · аспирин, Ribbon · адамантан, Темпера · шаростержневая модель ванилина в «Пигменте II». Сравнить десять вариантов кофеина.">
  </picture></a>
</p>

**Glint** обводит каждый атом тонким контуром. В **Riso** оттенки получаются при наложении двух красок, а в [**Raster**](https://spicmaff.github.io/glint-inertia/studio/?gallery=4AKE&render=raster&lang=ru) мелкие точки видны в полутенях. В **Ribbon** лента повторяет изгибы белковой цепи. Малые молекулы этот рендер строит из вокселей. В **Темпере** две краски подчёркивают рельеф [крамбина](https://spicmaff.github.io/glint-inertia/studio/?scene=1CRN&lang=ru). Для малых молекул включается **«Пигмент II»**. У [ванилина](https://spicmaff.github.io/glint-inertia/studio/?scene=vanillin&lang=ru) короткие мазки огибают каждый атом, а в кольце хорошо видны двойные связи.

[**Кофеин в десяти вариантах**](https://spicmaff.github.io/glint-inertia/studio/?scene=compare&lang=ru) — интерактивное сравнение пяти рендеров. Шаростержневые и пространственные модели вращаются синхронно. В режиме **Баланс** углерод в Glint тёмно-бирюзовый, в Riso — цвета индиго. В режиме **CPK** базовый цвет каждого элемента одинаков во всех десяти окнах.

[**Гемоглобин в трёх кристаллах**](https://spicmaff.github.io/glint-inertia/hemoglobin/?lang=ru). Сравните гемоглобин форели, человека и горного гуся. Переключитесь с асимметричной единицы на биологическую сборку, чтобы увидеть, как из цепей складывается тетрамер.

## Быстрый старт

1. [Откройте студию](https://spicmaff.github.io/glint-inertia/studio/?lang=ru) в браузере с WebGL 2. Для работы без интернета скачайте [HTML-файл](downloads/Glint-Inertia.html?raw=true). Язык меняется кнопками **EN / RU**.
2. Нажмите **PDB ID** и введите `4HHB`, чтобы загрузить гемоглобин из RCSB. Можно также открыть файл **PDB, mmCIF, MOL или SDF** либо [передать выделение из PyMOL](docs/guide.ru.md#быстрый-старт). В галерее уже есть [28 белков](examples/orbit/README.ru.md) и [16 малых молекул](examples/molecules/README.ru.md).
3. В разделе **Сборка и цепи** выберите биологическую сборку или отдельные цепи. Поверните модель мышью. Для анимации выберите **Поворот и пауза** и нажмите <kbd>Пробел</kbd>. Прозрачный фон для PNG и частота кадров для GIF настраиваются в меню **Экспорт**.
4. В меню **Сцена** скопируйте ссылку на модель из галереи или RCSB. Чтобы открыть сцену без интернета, выберите **Сохранить JSON**.

[Управление](docs/guide.ru.md#в-редакторе) · [Настройки примеров](docs/guide.ru.md#подборка) · [Сборка и тесты](docs/guide.ru.md#сборка-и-тесты)

---

[Michael Fofonov](https://orcid.org/0009-0000-3077-3344) · СПбАУ РАН им. Ж. И. Алферова &emsp; [Версия 1.0.0](docs/releases/v1.0.0.md#русский) · [Цитирование](docs/guide.ru.md#цитирование) · [Лицензии](NOTICE.md#русский)
