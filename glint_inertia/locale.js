// Display strings only. Source data, option values, exported styles and filenames
// are independent of the language, including when a local file has no storage.
let language='en';
const tr=(en,ru)=>language==='ru'?ru:en;
const languageKey='glint-inertia.language';

function preferredLanguage(){
  try{
    const saved=localStorage.getItem(languageKey);
    if(saved==='ru'||saved==='en')return saved;
  }catch{} // Storage may be disabled for file:// documents.
  return /^ru(?:-|$)/i.test(navigator.language)?'ru':'en';
}

function mountLanguage(){
  // Remember only the text nodes we own. Labels can contain a live checkbox,
  // icon or output. Replacing their entire contents would disconnect controls.
  const bindings=[];
  for(const node of document.querySelectorAll('[data-ru]')){
    const text=[...node.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.data.trim());
    const en=text.data,ru=en.replace(en.trim(),node.dataset.ru);
    bindings.push(()=>text.data=tr(en,ru));
  }
  for(const [attr,key] of [['aria-label','data-label-ru'],['title','data-title-ru']]){
    for(const node of document.querySelectorAll('['+key+']')){
      const en=node.getAttribute(attr),ru=node.getAttribute(key);
      bindings.push(()=>node.setAttribute(attr,tr(en,ru)));
    }
  }
  function apply(lang){
    language=document.documentElement.lang=lang;
    document.title='Glint Inertia · '+tr('Molecular graphics editor','Редактор молекулярной графики');
    for(const update of bindings)update();
  }
  for(const group of document.querySelectorAll('.language')){
    for(const [code,name] of [['en','English'],['ru','Русский']]){
      const button=document.createElement('button');
      button.type='button';
      button.lang=code;
      button.title=name;
      button.setAttribute('aria-label',name);
      button.textContent=code.toUpperCase();
      bindings.push(()=>button.setAttribute('aria-pressed',String(code===language)));
      button.onclick=()=>{
        if(language===code)return;
        apply(code);
        try{localStorage.setItem(languageKey,code);}catch{}
        refreshLanguage();
      };
      group.append(button);
    }
  }
  apply(preferredLanguage());
}

const ruPlurals=new Intl.PluralRules('ru');
function quantity(n,one,many,ru){
  const count=n.toLocaleString(tr('en-US','ru-RU'));
  const word=language==='en'?(n===1?one:many):ru[{one:0,few:1,many:2}[ruPlurals.select(n)]];
  return count+' '+word;
}
const moleculeNames={
  Caffeine:'Кофеин',Aspirin:'Аспирин',Benzene:'Бензол',Pyridine:'Пиридин',
  Naphthalene:'Нафталин',Cyclohexane:'Циклогексан',Ethanol:'Этанол',Acetone:'Ацетон',
  Acetonitrile:'Ацетонитрил','Acetic acid':'Уксусная кислота',DMSO:'Диметилсульфоксид',
  Dichloromethane:'Дихлорметан',Glycine:'Глицин',Vanillin:'Ванилин',
  'β-D-Glucose':'β-D-глюкоза',Adamantane:'Адамантан'
};
const moleculeName=name=>tr(name,moleculeNames[name]||name);

// The original protein gallery and atlas store Russian display names.
const englishNames={
  'Виллин HP36':'Villin HP36','Крамбин':'Crambin','Убиквитин':'Ubiquitin','Домен GB1':'GB1 domain',
  'Барстар':'Barstar','Лизоцим':'Lysozyme','Модель коллагена':'Collagen model','Миоглобин':'Myoglobin',
  'Кальмодулин':'Calmodulin','Тенасцин FNIII':'Tenascin FNIII','Димер REI':'REI dimer',
  'β-Лактоглобулин':'β-Lactoglobulin','Трансдуцин βγ':'Transducin βγ','Аденилаткиназа':'Adenylate kinase',
  'Триозофосфатизомераза':'Triosephosphate isomerase','Мальтодекстрин-связывающий белок':'Maltodextrin-binding protein',
  'Протеинкиназа A':'Protein kinase A','Аквапорин-1':'Aquaporin-1','Канал KcsA':'KcsA channel',
  'Порин':'Porin','Гемоглобин':'Haemoglobin','Иммуноглобулин G2a':'Immunoglobulin G2a','Ферритин':'Ferritin',
  'Индиго и роза':'Indigo and Rose','Апельсин и хвоя':'Orange and Pine','Синий фарфор':'Blue Porcelain',
  'Вишнёвый лак':'Cherry Lacquer','Кислотный джаз':'Acid Jazz','Прилив':'Tide','Киноварь':'Vermilion',
  'Ирис':'Iris','Охра и сажа':'Ochre and Soot','Электрический лёд':'Electric Ice',
  'Розовый грейпфрут':'Pink Grapefruit','Морской плакат':'Seaside Poster','Жёлтая бумага':'Yellow Paper',
  'Затмение':'Eclipse','Кобальт':'Cobalt','Шалфей':'Sage','Обратная печать':'Reverse Print',
  'Гранат':'Garnet','Цитрон':'Citron','Ночная смена':'Night Shift','Газетный оттиск':'Newsprint',
  'Лагуна':'Lagoon','Тёплый шёлк':'Warm Silk','Красный квадрат':'Red Square','Риф':'Reef',
  'Ультрамарин':'Ultramarine','Хурма':'Persimmon','Лунный сад':'Moon Garden','Мел и уголь':'Chalk and Charcoal',
  'Полярная ночь':'Polar Night','Фисташка':'Pistachio','Медь и патина':'Copper and Patina','Глициния':'Wisteria',
  'Тихий океан':'Pacific','Гранатовый сад':'Pomegranate Garden','Сигнальные огни':'Signal Lights',
  'Лишайник':'Lichen','Перламутр':'Mother of Pearl','Закат':'Sunset'
};
const galleryName=name=>tr(englishNames[name]||name,name);

const ruControls={
  Rendering:'Отрисовка',Texture:'Текстура',Inertia:'Инерция',
  radius:'Радиус атомов',line:'Контур',ghost:'Тонкие линии',relief:'Рельеф',contrast:'Контраст',
  flow:'Смешение цветов',pixel:'Размер ячейки',strength:'Пикселизация',squares:'Плотность квадратов',size:'Размер квадратов',
  gain:'Отклик',grid:'Задержка сетки',strain:'Сжатие',dye:'Задержка краски',fine:'Задержка линий',period:'Цикл, с'
};
const ruColours={
  'Vermilion · Teal':'Киноварь · Бирюза','Rose · Indigo':'Роза · Индиго',
  'Saffron · Cobalt':'Шафран · Кобальт','Quince · Pine':'Айва · Хвоя',
  'Jade · Plum':'Нефрит · Слива','Chalk · Graphite':'Мел · Графит',
  Seam:'Стык',Accent:'Акцент',
  Indigo:'Индиго',Jade:'Нефрит',Oxide:'Оксид','Night print':'Ночной оттиск',Graphite:'Графит',Custom:'Своя палитра',
  Outline:'Контур',Foil:'Фольга',Paper:'Бумага',Background:'Фон',Circle:'Круг',Highlights:'Свет',
  Shadows:'Тени',Warmth:'Тепло',Glint:'Блик','Glint core':'Центр блика','Ink A':'Краска A','Ink B':'Краска B',
  Stock:'Основа','Screen A':'Растр A','Screen B':'Растр B','Dot ink':'Точки','Light paper':'На свету',
  Deep:'Глубина',Ink:'Тушь',Teal:'Бирюза',Leaf:'Лист',Light:'Свет',Cream:'Крем',Other:'Прочие'
};
function colourName(name){
  if(language==='en')return name;
  return ruColours[name]||name.replace(/^Rim /,'Край ').replace(/^Metal /,'Металл ');
}

// Parsers and the renderer can also run outside the UI. Translate their
// diagnostics at the boundary, leaving native shader logs intact.
const ruErrors={
  'Missing or invalid biological assembly instructions.':'Данные о сборке неполны или содержат ошибку. Выберите другую сборку или исходные координаты.',
  'Over 200,000 atoms. Select fewer chains.':'Более 200 000 атомов. Выберите меньше цепей.',
  'Select at least one chain.':'Выберите хотя бы одну цепь.',
  'Use a V2000 MOL or SDF file.':'Откройте файл MOL или SDF в формате V2000.',
  'Invalid V2000 counts.':'Неверное число атомов или связей в V2000.',
  'Incomplete MOL record.':'Запись MOL неполная.',
  'WebGL 2 is unavailable. Enable graphics acceleration or try a WebGL 2 browser.':'WebGL 2 недоступен. Включите аппаратное ускорение или откройте файл в браузере с WebGL 2.',
  'Image exceeds this device’s texture limit.':'Размер изображения превышает предел текстуры на этом устройстве.',
  'GPU memory limit. Choose a smaller image.':'Недостаточно видеопамяти. Уменьшите размер изображения.',
  'GPU readback failed. Try a smaller export.':'Не удалось сохранить кадр. Выберите меньшее разрешение.',
  'Invalid atom coordinates in the PDB file.':'В файле PDB неверные координаты атомов.',
  'Over 200,000 atoms. Send a smaller selection from PyMOL.':'Более 200 000 атомов. Выберите меньший фрагмент в PyMOL.',
  'No PDB atoms found.':'В файле PDB нет атомов.',
  'Incomplete or invalid mmCIF data.':'Файл mmCIF неполный или содержит ошибку.',
  'Invalid atom coordinates in the mmCIF file.':'В файле mmCIF неверные координаты атомов.',
  'Missing element, atom or residue name in mmCIF.':'В файле mmCIF не указан элемент, имя атома или название остатка.',
  'No atom coordinates found in mmCIF.':'В файле mmCIF нет координат атомов.',
  'Unzip this file and open the .cif file.':'Распакуйте архив и откройте файл .cif.',
  'Cannot decompress this mmCIF file.':'Не удалось распаковать файл mmCIF.',
  'Enter a PDB ID such as 4HHB or pdb_00004hhb.':'Введите PDB ID, например 4HHB или pdb_00004hhb.',
  'Entry not found. Check the PDB ID.':'Запись не найдена. Проверьте PDB ID.',
  'The returned PDB ID does not match the request.':'PDB ID в файле не совпадает с запрошенным.',
  'RCSB could not serve this entry. Try again later.':'RCSB не вернул файл. Повторите попытку позже.',
  'RCSB took too long to respond. Try again.':'Время ожидания ответа RCSB истекло. Повторите попытку.',
  'Could not reach RCSB. Check your connection or open a local file.':'Нет связи с RCSB. Проверьте подключение к интернету или откройте локальный файл.',
  'No atoms left. Enable water, hydrogen or ligands under Structure.':'Все атомы скрыты. В разделе «Структура» включите воду, водород или лиганды.',
  'File exceeds 50 MB. Select a smaller part of the structure in PyMOL.':'Файл больше 50 МБ. Выделите в PyMOL нужную часть структуры.',
  'Preset file exceeds 1 MB.':'Файл пресета больше 1 МБ.',
  'Choose a Glint preset in JSON format.':'Выберите пресет Glint в формате JSON.',
  'Choose a valid Glint scene JSON file (version 1).':'Выберите файл сцены Glint в формате JSON (версия 1).',
  'This is a preset. Use Load preset.':'Это пресет. Нажмите «Загрузить пресет».',
  'This scene link is invalid or from a newer version.':'Ссылка на сцену повреждена или создана в более новой версии.',
  'The requested assembly or chains are unavailable.':'В структуре нет указанной сборки или цепей.',
  'Invalid atom count.':'Неверное число атомов.',
  'Invalid coordinates.':'Неверные координаты.',
  'Graphics context lost. Reopen this file to restore the studio.':'WebGL перестал отвечать. Заново откройте HTML-файл.',
  'Open a structure first.':'Сначала откройте структуру.',
  'PNG encoding failed.':'Не удалось сохранить PNG.'
};
function errorText(message){
  if(language==='en')return message;
  return ruErrors[message]||message
    .replace(/^Invalid MOL atom (\d+)\.$/,'Ошибка в записи атома $1 в MOL.')
    .replace(/^Invalid or unsupported MOL bond (\d+)\.$/,'Недопустимая связь $1 в MOL.')
    .replace(/^Ribbon annotation does not match /,'Разметка лент не соответствует структуре ');
}
