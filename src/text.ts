// Чистые функции оформления текста: степени, индексы, разбор ответа модели.
import { normalizeMath, plainMath, stripTex } from "./tex.ts";

// ---------- красивые степени и индексы, если модель всё же написала ^ или _ ----------
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻", "−": "⁻", "=": "⁼", "(": "⁽", ")": "⁾", n: "ⁿ", i: "ⁱ", x: "ˣ", y: "ʸ", a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", k: "ᵏ", m: "ᵐ", p: "ᵖ", t: "ᵗ", " ": "" };
const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "+": "₊", "-": "₋", "−": "₋", "=": "₌", "(": "₍", ")": "₎", a: "ₐ", e: "ₑ", o: "ₒ", x: "ₓ", n: "ₙ", m: "ₘ", k: "ₖ", t: "ₜ", " ": "" };
const conv = (t: string, map: Record<string, string>) => [...t].every((c) => c in map) ? [...t].map((c) => map[c]).join("") : null;
// Химические формулы и индексы: CH3 -> CH₃, H2SO4 -> H₂SO₄, A1B1 -> A₁B₁, x1 -> x₁ (коэффициент 2H2O не трогаем).
// Формулу, за которой стоит знак заряда (SO42-), не трогаем: где индекс, а где заряд, по записи не понять.
// Номер задания с буквой («№A1», «Задание B2», «Часть C1») это не формула: цифра в нём остаётся цифрой.
const CHEM = /(?<![A-Za-z0-9_.,№]|№\s|[Зз]адани[ея]\s|[Зз]адач[аи]\s|[Вв]ариант\s|[Чч]аст[ьи]\s)(\d*)((?:[A-Z][a-z]?\d*|\((?:[A-Z][a-z]?\d*)+\)\d*)+)(?![A-Za-z0-9₀-₉]|[+−-](?![A-Za-z0-9(]))/g;
const ION = /(?<![A-Za-z0-9])([A-Z][a-z]?)(\d)([+−-])(?![A-Za-z0-9(])/g; // Fe3+ -> Fe³⁺: заряд простого иона
const IDX = /(?<![A-Za-zА-Яа-я0-9])([a-z])(\d{1,2})(?![\d.,]?\d|[₀-₉])/g; // 1A2₁₆ и a1₁₆ это числа в другой системе счисления
export function subscripts(text: string, sub: (d: string) => string): string {
  return text
    .replace(CHEM, (_m: string, k: string, tok: string) => k + (/\d/.test(tok) ? tok.replace(/(?<=[A-Za-z)])\d+/g, sub) : tok))
    .replace(IDX, (_m: string, l: string, d: string) => l + sub(d));
}

// Признаки задания про электронную таблицу: слово «ячейка», формула «=A1*B2», ссылка со знаком $ ($A$1, C$3).
// То же в задании про системы счисления: 1A2 и F1 там числа, а не формулы с индексом.
// В таком задании C2 и A1 это ячейки, а не углерод с индексом: индексы там не ставим.
// То же в шахматной задаче: a1 и h8 это клетки доски, а не члены последовательности.
const SHEET = /[Яя]чейк|[Шш]естнадцатеричн|16-ричн|[Сс]истем\S* счисления|[Ээ]лектронн\S* таблиц|Excel|[Шш]ахмат|[Лл]ад(?:ья|ьи|ью|ье|ей|ьей|ьям|ьями|ьях)(?![а-яё])|[Фф]ерз[ьяюеёи]|(?<![^\s"'«(`])=\$?[A-Z]{1,3}\$?\d|\$[A-Z]{1,3}\$\d|[A-Z]{1,3}\$\d/;
export const sheetContext = (text: string): boolean => SHEET.test(text);
// sheet: текст из задания про электронную таблицу (по умолчанию определяется по самому тексту)
export function prettyMath(text: string, sheet = sheetContext(text)): string {
  const fix = (map: Record<string, string>) => (m: string, g1?: string, g2?: string) => conv(g1 ?? g2 ?? "", map) ?? m;
  // адреса сайтов и код в `…` не трогаем: в них цифры после букв и знак ^ значат своё
  return text.split(/(https?:\/\/\S+|`[^`\n]+`)/).map((piece, i) => {
    if (i % 2) return piece;
    // основание системы счисления: «101_2» -> «101₂», «A1_16» -> «A1₁₆» (раньше химических индексов, иначе вышло бы «A₁_16»)
    const based = piece.replace(/(?<=[0-9A-F])_\{?(2|8|10|16)\}?(?![\d_]|[.,]\d)/g, (m, b: string) => conv(b, SUB) ?? m);
    const t = (sheet ? based : subscripts(based.replace(ION, (_m, el: string, d: string, sign: string) => el + SUP[d] + SUP[sign]), (d) => conv(d, SUB) ?? d))
      .replace(/(?<![А-Яа-я])(мм|см|дм|км|м)([23])(?!\d)/g, (_m, u, d) => u + SUP[d]); // см2 -> см²
    return t
      // показатель в скобках: число со знаком и одна буква становятся значками без скобок (10^(-3) -> 10⁻³),
      // составной остаётся как написан («2^(n + 1)», «e^(-x)»): мелкие надстрочные скобки на экране очков не разобрать
      .replace(/\^\{([^{}]{1,12})\}|\^\(([^()]{1,12})\)/g, (m, a, b) => (b ? (/^\s*[+−-]?\d+[+−-]?\s*$|^\s*[a-z]\s*$/.test(b) ? conv(b, SUP) : null) : conv(a, SUP)) ?? m)
      // Заряд иона: «Mn^2+» -> «Mn²⁺», «SO₄^2-» -> «SO₄²⁻», «H^+» -> «H⁺». Только после химического символа и перед
      // концом записи: «x^2-√3» и «a^2+ b» это обычные вычитание и сложение.
      .replace(/(?<=[A-Z][a-z]?|[₀-₉)\]])\^([0-9]*[+−-])(?=$|[\s,.;:)\]])/g, fix(SUP))
      // Показатель из цифр: «x^2» -> «x²», «10^-3» -> «10⁻³». Не трогаем десятичный показатель («5^0,36», иначе вышло бы «5⁰,36»)
      // и показатель, за которым сразу буква или скобка («3^2x»: значок сделал бы из него 9x)
      .replace(/\^([+−-]?[0-9]+(?![.,]?\d|[a-zA-Zа-яё(^])|[nixyabcdekmpt](?![a-zA-Z^]))/g, fix(SUP))
      .replace(/_\{([^{}]{1,12})\}/g, fix(SUB))
      .replace(/(?<=[A-Za-zА-Яа-я)\]])_([0-9]+|[aeoxnmkt](?![a-zA-Z]))/g, fix(SUB))

      .replace(/([\^_])\{([^{}\n]*)\}/g, "$1($2)"); // степень без надстрочных знаков: «x^(2k+1)», фигурных скобок в тексте не остаётся
  }).join("");
}

// Рисунок модели: <svg> с xmlns или viewBox. Голое слово «<svg>» в тексте рисунком не считаем.
const DRAWING = "<svg\\s[^>]*\\b(?:xmlns|viewBox)\\b[^>]*>";
const drawn = () => new RegExp(`${DRAWING}[\\s\\S]*?<\\/svg>`, "gi");

// Сырой ответ модели -> текст (формулы LaTeX, если они есть, остаются как есть) + рисунки отдельно.
// Код программ (между строками ```) не трогаем вовсе.
export function splitAnswer(raw: string): { text: string; svgs: string[] } {
  const svgs: string[] = [];
  const src = raw
    .replace(new RegExp("```[a-z]*\\s*(" + DRAWING + "[\\s\\S]*?<\\/svg>)\\s*```", "gi"), "$1") // рисунок, завёрнутый в блок кода
    .replace(new RegExp("```[a-z]*\\s*(" + DRAWING + "[\\s\\S]*)$", "i"), (_m, tail: string) => (/<\/svg>/i.test(tail) ? tail : "")); // блок с рисунком оборван
  const pieces = src.split(/(```[\s\S]*?```)/);
  const last = pieces.length - 1 - ((pieces.length - 1) % 2); // последний кусок обычного текста
  const text = pieces.map((piece, i) => {
    if (i % 2) return piece;
    let t = piece.replace(drawn(), (m) => (svgs.push(m), ""));
    if (i === last) t = t.replace(new RegExp(`${DRAWING}[\\s\\S]*$`, "i"), ""); // недописанный рисунок в самом конце
    // запись формул LaTeX приводим к одному виду («$…$» в одной строке) здесь, один раз.
    // Жирный шрифт Markdown («**Ответ:**») снимаем, но степень в строке кода («a**2 + b**2») не трогаем:
    // у выделения звёздочки стоят на границах слова, у степени внутри него.
    // Выделение одной звёздочкой снимаем только вокруг слов («*Дано:* m = 2 кг», «*Present Simple*») и вокруг целой строки («*Ответ: x = 5*»):
    // звёздочки вокруг одной буквы между операндами («2 *a* 3») это умножение.
    return normalizeMath(t.replace(/(?<![\p{L}\p{N}*)\]])\*\*(?=[^\s*])([^*\n]+?)(?<=[^\s*])\*\*(?![\p{L}\p{N}*(])/gu, "$1").replace(/(?<=^|\s)\*((?=[^*\n]*\p{L}{2})\p{L}[\p{L} ]{0,40}[:!?]?)\*(?=$|[\s.,:;!?)])/gmu, "$1").replace(/^([ \t]*)\*(?=[^\s*])([^*\n]*[А-Яа-яЁё=][^*\n]*)(?<=[^\s*])\*[ \t]*$/gmu, "$1$2").replace(/^([ \t]*)(?:\*|__)Ответ:?(?:\*|__):?/gm, "$1Ответ:").replace(/^#{1,6}\s+/gm, ""));
  }).join("").replace(/\n{3,}/g, "\n\n").trim();
  return { text, svgs };
}

// Раньше первая строка ответа была служебной: «ВИД: страница» или «ВИД: текст». Теперь ответ всегда текст, и модель
// её не пишет. Но в памяти чата ещё лежат старые ответы с этой строкой, и модель может её повторить: убираем, чтобы
// читатель её не увидел. Вне блоков кода убираем все такие строки.
type Look = "page" | "text";
// Самая первая строка ответа читается терпимо: модель может написать «**ВИД: страница**», «Вид: текст (химия)»,
// «ВИД — страница». Дальше по тексту убирается только точная запись: строка задания вроде «Вид: несовершенный» остаётся.
const LOOK_FIRST = /^\s*[*_#>`«"]*\s*вид(?:\s+ответа)?\s*[*_`]*\s*[:—–-]\s*[*_`«"]*\s*(страниц|текст)[^\n]*(?:\n|$)/iu;
const LOOK_LINE = /^[ \t]*ВИД:[ \t]*([\p{L}-]+)[ \t.]*(?:\n|$)/gmu;
export function lookOf(raw: string): { look: Look | null; text: string } {
  let look: Look | null = null;
  const first = LOOK_FIRST.exec(raw);
  let src = raw;
  if (first) {
    look = first[1].toLowerCase() === "текст" ? "text" : "page";
    src = raw.slice(first[0].length);
  }
  let cut = Boolean(first);
  const text = src.split(/(```[\s\S]*?```)/).map((piece, i) => (i % 2 ? piece : piece.replace(LOOK_LINE, (m, w: string) => {
    const kind: Look | null = /^страниц/i.test(w) ? "page" : /^текст(ом|овый|овая)?$/i.test(w) ? "text" : null;
    if (!kind) return m;
    look ??= kind;
    cut = true;
    return "";
  }))).join("");
  return { look, text: cut ? text.replace(/^\s*\n/, "") : raw };
}

// ---------- таблицы ----------
// Таблица в сообщении идёт строками через черту, без линий и выравнивания: «x | y | F». Так её пишет сама модель.
// Если она по привычке написала таблицу Markdown («| a | b |» с чертой «|---|---|» под шапкой), переводим её в тот же вид.
// Строка таблицы -> ячейки. Черта внутри формулы $…$ (модуль) ячейки не делит. null: это не строка таблицы
export function cells(line: string): string[] | null {
  const t = line.trim();
  if (t.length < 3 || !t.startsWith("|") || !t.endsWith("|")) return null;
  const out: string[] = [];
  let cur = "", math = false;
  for (let i = 1; i < t.length - 1; i++) {
    const ch = t[i];
    if (ch === "\\" && i + 1 < t.length - 1) cur += t[++i] === "|" && !math ? "|" : ch + t[i];
    else if (ch === "|" && !math) (out.push(cur.trim()), (cur = ""));
    else {
      // знак $ без пары дальше по строке это не формула («Цена, $»): ячейки он не склеивает
      if (ch === "$" && (math || t.indexOf("$", i + 1) > 0)) math = !math;
      cur += ch;
    }
  }
  out.push(cur.trim());
  return math || out.length < 2 ? null : out;
}
const ruleRow = (c: string[]) => c.every((x) => /^:?-{2,}:?$/.test(x));
// Таблица, которая начинается в строке i: шапка, черта, хотя бы одна строка. Черта обязательна:
// по ней таблицу не спутать с двумя строками вида «|x| = |y|»
export function tableAt(lines: string[], i: number): { rows: string[][]; end: number } | null {
  const head = cells(lines[i] ?? ""), rule = cells(lines[i + 1] ?? "");
  if (!head || !rule || ruleRow(head) || !ruleRow(rule)) return null;
  const rows = [head];
  let end = i + 1;
  for (let k = i + 2; k < lines.length; k++) {
    const row = cells(lines[k]);
    if (!row) break;
    // следом за этой строкой стоит черта: это шапка следующей таблицы, а не строка нашей
    const next = cells(lines[k + 1] ?? "");
    if (!ruleRow(row) && next && ruleRow(next)) break;
    if (!ruleRow(row)) rows.push(row);
    end = k;
  }
  if (rows.length < 2) return null;
  const n = Math.max(...rows.map((r) => r.length));
  return { rows: rows.map((r) => Array.from({ length: n }, (_, j) => r[j] ?? "")), end };
}
// Пустая ячейка и ячейка из одного дефиса идут коротким тире: иначе не видно, в каком столбце значение,
// а строку, которая начинается с «- », WhatsApp принял бы за пункт списка.
// Пару звёздочек из соседних ячеек WhatsApp тоже сделал бы жирной: проверяем готовую строку.
export const textTable = (rows: string[][]): string => rows.map((r) => stars(r.map((c) => (c === "" || c === "-" ? "–" : c)).join(" | "))).join("\n");

// Знаки с клавиатуры: умножение «*», минус «-», деление «/». Модель пишет так сама; сюда попадает то, что она написала
// по привычке или формулой LaTeX. Знак × между родителями в скрещивании (♀Aa × ♂aa) остаётся.
const signs = (line: string): string => {
  // код в `…` не трогаем: в нём знаки значат своё
  const t = line.split(/(`[^`\n]+`)/).map((piece, i) => {
    if (i % 2) return piece;
    return piece
      // (пометка справа от преобразования «| ·4» остаётся отдельно от своей черты: «| *4»;
      // точка в кристаллогидрате CuSO₄·5H₂O это не умножение)
      .replace(/(\|[ \t])?\s*[·⋅∙](?!\d*H[₂2]O)\s*/g, (_m, bar?: string) => (bar ? "| *" : "*"))
      .replace(/−/g, "-")
      .replace(/\s*÷\s*/g, "/")
      // знак × меняем только между числами и скобками («128×256», «2 × (3 + 1)»): между буквами это скрещивание (AA × aa)
      .replace(/(?<=[\d)])\s*×\s*(?=[\d(√])/g, "*");
  }).join("");
  // WhatsApp делает из строки, которая начинается с «- », пункт списка, и минус пропадает. В строке-соотношении,
  // которая начинается с числа или скобки и в которой нет слов («- 5x = 10»), минус ставим слитно. Остальное
  // («- m = 2 кг», «- 2 км = 2000 м», «- 2 корня») это и есть пункт списка: его не трогаем, иначе у величины появился бы минус.
  const out = stars(t);
  return /^\s*- [\d(√]/.test(out) && /[=<>≤≥]/.test(out) && !/[А-Яа-яЁё%]|^\s*- \d+\)/.test(out) ? out.replace(/^(\s*)- /, "$1-") : out;
};
// WhatsApp выделяет жирным текст между двумя звёздочками и сами звёздочки прячет: «(a + b)*c*(d + e)» показал бы
// «(a + b)c(d + e)». Открывающей он считает звёздочку не после буквы или цифры, закрывающей не перед ними.
// Строку, где такая пара есть, пишем с пробелами вокруг звёздочек: тогда выделения нет.
const WORD = /[\p{L}\p{Nd}]/u;
export function stars(line: string): string {
  // код в `…` WhatsApp не форматирует: звёздочки в нём не считаем и не раздвигаем
  const code = line.split(/(`[^`\n]+`)/);
  const t = code.map((piece, i) => (i % 2 ? "`".repeat(piece.length) : piece)).join("");
  const at = [...t.matchAll(/\*/g)].map((m) => m.index);
  if (at.length < 2) return line;
  const opens = (i: number) => (i === 0 || !WORD.test(t[i - 1])) && i + 1 < t.length && !/[\s*]/.test(t[i + 1]);
  const closes = (j: number) => !/[\s*]/.test(t[j - 1]) && (j + 1 >= t.length || !WORD.test(t[j + 1]));
  const risky = at.some((i, k) => opens(i) && at.slice(k + 1).some((j) => j > i + 1 && closes(j)));
  if (!risky) return line;
  // (звёздочка в начале строки остаётся слитной: «* » в начале WhatsApp принял бы за пункт списка)
  // («**» это степень в строке кода: раздвигаем её целиком, «x ** 2», а не по одной звёздочке)
  return code.map((piece, i) => (i % 2 ? piece : piece.replace(/[ \t]*(\*\*|\*)[ \t]*/g, " $1 "))).join("").trim().replace(/^(\*\*?) /, "$1");
}

// Ответ модели -> текст для WhatsApp: формулы в строку знаками, код программ как есть, таблицы строками через черту.
// Формулу LaTeX, если модель её всё же написала, переводим в ту же запись: сырой разметки читатель не видит никогда.
export function plainText(text: string): string {
  // признак задания про электронную таблицу считаем один раз по всему тексту: слово «ячейка» стоит до таблицы,
  // а адреса A1 и C2 в ней самой и после неё
  const sheet = sheetContext(text);
  // В строке-заголовке задания («№A1», «Часть 2 – B1 (C3)») буква с цифрой это номер, а не формула: индексы там не ставим
  // (в заголовке «Вариант 1 · №3» точка это разделитель, а не умножение: знаки там не меняем)
  const plain = (t: string) => t.split("\n").map((l) => {
    const head = HEAD.test(l) && l.trim().length <= 60;
    const out = prettyMath(stripTex(plainMath(l)), sheet || head);
    return head ? out : signs(out);
  }).join("\n");
  return text.split(/(```[\s\S]*?```)/).map((piece, i) => {
    if (i % 2) return piece;
    if (!/^[ \t]*\|.*\|[ \t]*$/m.test(piece)) return plain(piece);
    const lines = piece.split("\n");
    const out: string[] = [];
    let buf: string[] = [];
    let table = false; // прошлым куском была таблица: две таблицы подряд разделяем пустой строкой, иначе они сольются в одну
    const flush = () => {
      if (buf.length) (out.push(plain(buf.join("\n"))), (table = false));
      buf = [];
    };
    for (let k = 0; k < lines.length; k++) {
      const t = tableAt(lines, k);
      if (!t) {
        buf.push(lines[k]);
        continue;
      }
      flush();
      if (table) out.push("");
      out.push(textTable(t.rows.map((r) => r.map((c) => plain(c).replace(/\s+/g, " ").trim()))));
      table = true;
      k = t.end;
    }
    flush();
    return out.join("\n");
  }).join("");
}

// «№3», «Вариант 1 · №3», «Физика · №1»; номер с буквой без знака № («A1», «В2.») тоже заголовок, если стоит в строке один
export const HEAD = /^\s*(([^·\n]{1,30}·\s*){0,2}(№|Задание|Задача)|Исправляю|Вариант\s|[A-ZА-ЯЁ]\d{1,2}[.)]?\s*$)/;
// (граница слова \b кириллицу не понимает, поэтому конец слова проверяем сами)
const OTHER = /^(Ответ|Дано|Найти|Доказать|Решение|Доказательство|Обоснование|Проверка|ОДЗ|Если|Не видно|Прочитал|Прочитано|Правило)(?![\p{L}\p{N}])|^\d+\)|^[а-я]\)|^```|^@@@/u;

// Ответ, начатый в строке i («Ответ: …»). Модель иногда переносит его на следующую строку:
// хвост присоединяем, иначе в рамке и в списке ответов осталась бы половина.
// Возвращает сам ответ и номер последней строки, которая в него вошла.
export function answerAt(rows: string[], i: number): { value: string; last: number } {
  let value = rows[i].trim().replace(/^Ответ:\s*/, "");
  let last = i;
  const tail = rows.reduce((k, r, n) => (r.trim() ? n : k), -1); // последняя непустая строка задания
  for (let k = i + 1; k < rows.length && k <= i + 3; k++) {
    const next = rows[k].trim();
    if (!next || OTHER.test(next) || HEAD.test(next)) break;
    // хвост берём, только когда ответ явно не закончен: строка пустая, оборвана на запятой или тире,
    // либо следом идёт последняя строка задания, которая и заканчивает фразу
    const open = !value || /[,;:—–(]$/.test(value);
    const closes = !/[.!?…]$/.test(value) && k === tail && /[.!?…]$/.test(next);
    if (!open && !closes) break;
    value = value ? `${value} ${next}` : next;
    last = k;
  }
  return { value, last };
}

// Задание из одного заголовка и строки ответа (тест, краткий ответ): в списке ответов оно видно целиком,
// отдельным блоком его не повторяем. Длинный ответ список обрезал бы, поэтому такое задание кратким не считается.
// Задание с двумя прочтениями («Если в условии 28:» и ответ под каждым) тоже краткое: оба ответа стоят в списке.
// Пометка «Решено выше.» читателю ничего не даёт: с ней задание остаётся строкой списка, а не отдельным блоком.
// Правило осторожное: кратким считается только задание, которое список показывает целиком. Строки берём те же,
// что и список (с пустыми: на пустой строке ответ кончается), и любая строка, которой в списке не будет, оставляет задание блоком.
const DONE = /^решено\s+(?:выше|ранее|раньше)[.!]?$/i;
// строка прочтения целиком: двоеточие внутри неё («отношение 3:4») остаётся в подписи
const LABEL = /^Если в условии\s+(.+):$/;
export function brief(part: string): boolean {
  if (part.includes("```")) return false;
  const rows = part.split("\n").map((l) => l.trim());
  const first = rows.findIndex(Boolean);
  if (first < 0 || !HEAD.test(rows[first]) || rows[first].replace(/[:.]+$/, "").length > 40) return false;
  let done = false, labelled = 0, bare = 0;
  for (let i = first + 1; i < rows.length; i++) {
    if (!rows[i]) continue;
    if (DONE.test(rows[i])) {
      done = true;
      continue;
    }
    if (LABEL.test(rows[i])) {
      labelled++;
      i++;
    } else bare++;
    if (i >= rows.length || !/^Ответ:/.test(rows[i])) return false;
    const a = answerAt(rows, i);
    if (!a.value) return false;
    i = a.last;
  }
  const count = labelled + bare;
  if (!count) return done; // «№3» и «Решено выше.»: в списке стоит «решено выше»
  if (bare && (bare > 1 || labelled)) return false; // два ответа без прочтений это уже решение по пунктам, а не строка теста
  // каждый ответ дошёл до списка (отсылка «программа в решении» туда не идёт), и список его не обрежет
  const answers = answersOf(rows);
  return answers.length === count && joined(answers).length <= 140;
}

// Ответы задания в том виде, в каком они стоят в списке. Прочтение неразборчивого условия («Если в условии 28:»)
// подписывает свой ответ: «при 28: 5 м». Прочтение, названное словами, после «при» стояло бы не в том падеже,
// поэтому оно идёт с «если»: «если алфавит из 64 символов: 300».
function answersOf(rows: string[]): string[] {
  const answers: string[] = [];
  let branch = "";
  for (let i = 0; i < rows.length; i++) {
    const b = LABEL.exec(rows[i]) ?? /^Если в условии\s+(.+?):/.exec(rows[i]);
    if (b) branch = b[1];
    if (!/^Ответ:/.test(rows[i])) continue;
    const a = answerAt(rows, i);
    // отсылку «в решении» убираем у каждого ответа отдельно: «да» рядом с «в решении.» остаётся в списке
    const v = a.value ? valueOf(a.value) : null;
    // словами названо и прочтение с предлогом или в кавычках: «в алфавите 64 символа», «в 28», «„алфавит из 64“»
    const lead = /^[«"„(]?(?:[вскуо]\s+\S|[а-яё]{2,})/i.test(branch) ? "если" : "при";
    const low = v?.toLowerCase() ?? "", label = branch.toLowerCase();
    if (v) answers.push(branch && !low.startsWith(`при ${label}`) && !low.startsWith(`если ${label}`) ? `${lead} ${branch}: ${v}` : v);
    branch = "";
    i = a.last;
  }
  return answers;
}
// несколько ответов идут через «;», точка в конце каждого перед ним не нужна
const joined = (answers: string[]): string => (answers.length > 1 ? answers.map((a, k) => (k < answers.length - 1 ? a.replace(/(?<!\.)\.$|;+$/, "") : a)).join("; ") : answers[0] ?? "");

// Заголовок задания в виде ключа: по нему исправленное задание встаёт на место прежнего, а рисунок находит своё задание
// (точка внутри номера остаётся: «№1.2» и «№12» это разные задания)
export const headKey = (s: string): string => s.toLowerCase().replace(/^\s*исправляю\s*/, "").replace(/\s/g, "").replace(/[.:]+$/, "");
export function headOf(part: string): string {
  const top = part.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3);
  return headKey(top.find((l) => HEAD.test(l) && l.length <= 60) ?? "");
}
// Номер задачи, для которой сделан рисунок: первая подпись в левом верхнем углу («№3», «Вариант 2 · №1»)
export function figureLabel(svg: string): string {
  const m = /<text\b[^>]*>([\s\S]*?)<\/text>/i.exec(svg);
  return (m?.[1] ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

// Вторая проверка нашла ошибку, и основная модель переписала эти задания: ставим их на место прежних.
// Задание с тем же заголовком заменяется; единственное задание заменяется и без совпадения заголовка;
// задание, которого в ответе не было (пропущенное), добавляется в конец. Рисунок с тем же номером заменяет старый.
// Заголовок сверяется сначала точно, потом по номеру задания: «№1 (2 балла)» и «№1», «Задание 5» и «№5» это одно задание.
// Вариант и предмет сужают выбор, только если они названы в исправлении: «№3» подходит и к «Вариант 1 · №3», и к «Вариант 2 · №3».
// lost: исправления, для которых подходит несколько заданий или у которых нет заголовка. Ставить их наугад нельзя:
// рядом с исправленным осталось бы ошибочное решение.
function taskId(part: string): { num: string; variant: string; subject: string } | null {
  const top = part.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3);
  const line = (top.find((l) => HEAD.test(l) && l.length <= 60) ?? "").toLowerCase().replace(/^исправляю\s*/, "");
  const num = /(?:№\s*|задани[ея]\s+|задач[аи]\s+)([\p{L}\p{N}]+(?:\.\p{N}+)*)/u.exec(line)?.[1] ?? /^([a-zа-яё]\d{1,2})[.)]?$/.exec(line)?.[1];
  if (!num) return null;
  const segs = line.split("·").map((x) => x.trim());
  const subject = segs.length > 1 && !/^вариант/.test(segs[0]) && !/^(№|задани|задач)/.test(segs[0]) ? segs[0] : "";
  return { num, variant: /вариант\s*([\p{L}\p{N}]+)/u.exec(line)?.[1] ?? "", subject };
}
export function mergeFix(parts: string[], svgs: string[], fix: { parts: string[]; svgs: string[] }): { parts: string[]; svgs: string[]; changed: string[]; lost: string[] } {
  const out = [...parts];
  const keys = out.map(headOf);
  const taken = new Set<number>();
  const changed: string[] = [], lost: string[] = [];
  for (const p of fix.parts) {
    const k = headOf(p);
    const name = (p.split("\n").map((l) => l.trim()).find(Boolean) ?? "").slice(0, 40);
    const free = (ok: (i: number) => boolean) => keys.flatMap((_h, i) => (!taken.has(i) && ok(i) ? [i] : []));
    let hit = k ? free((i) => keys[i] === k) : [];
    const id = taskId(p);
    if (hit.length !== 1 && id) {
      hit = free((i) => {
        const x = taskId(out[i]);
        return !!x && x.num === id.num && (!id.variant || !x.variant || x.variant === id.variant) && (!id.subject || !x.subject || x.subject === id.subject);
      });
    }
    let at = hit.length === 1 ? hit[0] : -1;
    // задание одно: заменяется и без совпадения заголовка, но не когда у исправления явно другой номер (это пропущенное задание)
    const only = out.length === 1 && fix.parts.length === 1 ? taskId(out[0]) : null;
    if (at < 0 && out.length === 1 && fix.parts.length === 1 && !(id && only && id.num !== only.num)) at = 0;
    if (at < 0 && (hit.length > 1 || !k)) {
      lost.push(name);
      continue;
    }
    // слово «Исправляю» в заголовке читателю не нужно: он получает один готовый ответ, а не историю правок
    const clean = p.replace(/^(\s*)Исправляю\s+(?=\S)/, "$1");
    if (at >= 0) out[at] = clean;
    else at = out.push(clean) - 1; // задания с таким номером в ответе не было: оно было пропущено
    keys[at] = headOf(clean);
    taken.add(at);
    changed.push(name.replace(/^Исправляю\s+/, ""));
  }
  // Рисунок из исправления заменяет прежний рисунок своего задания.
  // Рисунок без подписи относим к единственному исправленному заданию.
  const redone = new Set<number>();
  for (const s of fix.svgs) {
    const at = ownerOf(s, out);
    if (at >= 0) redone.add(at);
    else if (taken.size === 1) redone.add([...taken][0]);
  }
  return { parts: out, svgs: [...svgs.filter((s) => !redone.has(ownerOf(s, out))), ...fix.svgs], changed, lost };
}

// Задание, к которому относится рисунок: по подписи в его левом верхнем углу. Ищем так же мягко, как исправление:
// точное совпадение заголовка, потом номер (вариант и предмет сужают выбор, если названы). -1: задание не нашлось.
export function ownerOf(svg: string, list: string[]): number {
  const label = figureLabel(svg), k = headKey(label), id = taskId(label);
  const exact = list.findIndex((x) => k !== "" && headOf(x) === k);
  if (exact >= 0) return exact;
  const hit = id ? list.flatMap((x, i) => {
    const t = taskId(x);
    return t && t.num === id.num && (!id.variant || !t.variant || t.variant === id.variant) && (!id.subject || !t.subject || t.subject === id.subject) ? [i] : [];
  }) : [];
  return hit.length === 1 ? hit[0] : -1;
}

// От задания есть только заголовок: ответ оборвался сразу после него. Отдельным сообщением такое задание не идёт.
const bare = (part: string): boolean => {
  const rows = part.split("\n").map((l) => l.trim()).filter(Boolean);
  return rows.length === 1 && HEAD.test(rows[0]) && rows[0].length <= 60;
};

// Короткий список ответов: он идёт первым сообщением. На маленьком экране видно прежде всего его.
export function card(parts: string[], title = "✅ Ответы"): string {
  const lines = parts.map((p, n) => {
    const rows = p.replace(/```[\s\S]*?```/g, "").split("\n").map((l) => l.trim());
    const head = (rows.find((l) => HEAD.test(l) && l.length <= 60) ?? `Задание ${n + 1}`).replace(/[:.]+$/, "").slice(0, 40);
    // задания без ответа: условие не видно целиком (нужно переснять), это доказательство, или ответ оборван на заголовке
    let answer = joined(answersOf(rows))
      || (rows.some((l) => /^Не видно:/.test(l)) ? "не видно условия, пересними ближе" : rows.some((l) => DONE.test(l) || /решено выше/i.test(l)) ? "решено выше" : bare(p) ? "не дописано" : "см. решение");
    // («уравнения 1)–4) в решении.» в списке ничего не говорит: такой ответ выше отброшен, и здесь стоит «см. решение»)
    if (answer.length > 140) {
      // режем по смыслу: после целого пункта, иначе после запятой, и только потом по слову
      const cut = answer.slice(0, 139);
      const at = [cut.lastIndexOf("; "), cut.lastIndexOf(", "), cut.lastIndexOf(" ")].find((i) => i > 70) ?? -1;
      answer = (at > 0 ? cut.slice(0, at) : cut).replace(/[;,]$/, "") + "…";
    }
    return stars(`${head}: ${answer}`);
  });
  return `${title}\n${lines.join("\n")}`;
}

// Делит одно длинное задание по строкам. Блок кода, попавший на границу, закрываем и открываем заново:
// иначе WhatsApp покажет голые ``` и потеряет отступы.
function pieces(block: string, max: number): string[] {
  const out: string[] = [];
  let piece = "";
  let fence = ""; // открывающая строка блока кода, внутри которого мы сейчас
  const push = () => {
    out.push(fence && piece ? `${piece}\n\`\`\`` : piece);
    piece = fence;
  };
  for (const whole of block.split("\n")) {
    // строка длиннее сообщения: режем на куски, ничего не теряя
    for (let s = 0; s === 0 || s < whole.length; s += max - 8) {
      const line = whole.slice(s, s + max - 8);
      const closing = fence !== "" && /^\s*```/.test(whole); // закрывающая строка блока всегда остаётся в своём куске
      if (piece && !closing && piece.length + line.length + 1 + (fence ? 4 : 0) > max) push();
      piece = piece ? `${piece}\n${line}` : line;
    }
    if (/^\s*```/.test(whole)) fence = fence ? "" : whole.trim();
  }
  if (piece && piece !== fence) out.push(piece);
  return out;
}

// Текст, который переписывают в тетрадь: служебная строка ответа в нём мешает.
// «Ответ: сочинение, 250 слов.» уходит в заголовок («№27 · 250 слов»), «Ответ: уравнения 1)–4) в решении.» убирается совсем.
export function tidy(part: string): string {
  const rows = part.split("\n");
  const at = rows.findLastIndex((r) => /^\s*Ответ:/.test(r));
  if (at < 0 || rows.slice(at + 1).some((r) => r.trim()) || part.includes("```")) return part;
  const line = rows[at].trim();
  const size = /^Ответ:\s*(?:сочинение|эссе|письмо|изложение)[^\d\n]{0,20}(\d+)\s*слов[оа]?\.?$/i.exec(line);
  const answer = line.replace(/^Ответ:\s*/, "");
  const value = size ? null : valueOf(answer);
  if (value !== null) {
    // у ответа со значением убираем только хвост-отсылку: «12 см² – расчёт в решении.» -> «12 см².»
    if (value !== answer) rows[at] = rows[at].replace(answer, () => value);
    return rows.join("\n");
  }
  const rest = rows.slice(0, at);
  while (rest.length && !rest[rest.length - 1].trim()) rest.pop();
  if (rest.filter((r) => r.trim()).length < 2) return part; // кроме заголовка ничего нет: строку оставляем
  if (size) {
    const n = `${size[1]} ${words(Number(size[1]))}`;
    const head = rest.findIndex((r) => HEAD.test(r) && r.trim().length <= 60);
    if (head >= 0) rest[head] = `${rest[head].trimEnd()} · ${n}`;
    else rest.push(`(${n})`);
  }
  return rest.join("\n");
}

// «271 слово», «202 слова», «250 слов»
const words = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "слово" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "слова" : "слов");

// Строка ответа, которая только отсылает к решению и своего значения не несёт: «уравнения 1)–4) в решении.», «программа в решении.»
// После слова допускаются одно-два слова и номера пунктов; запятая, двоеточие или значение делают строку ответом по существу.
const REFER = /^(?:уравнени[ея]|реакци[ия]|превращени[ея]|цепочка|схема|программа|код|решение|построение|черт[её]ж|рисунок|график|доказательство|таблица|разбор|текст|перевод|план)(?![а-яё])(?:\s+[a-zа-яё]+){0,2}(?:\s+\d+\)(?:\s*[–—-]\s*\d+\))?(?:\s*(?:,|и)\s*\d+\))*)?\s+в решении\.?$/i;
const BARE = /^(?:см\.?\s*|смотри(?:те)?\s+)?(?:вс[её]\s+)?(?:(?:ответы?|подробно|подробности|пояснени[ея]|объяснени[ея])\s+)?в решении\.?$/i;
// признаки значения: цифра, знак, латинская буква
const VALUE = /[\d=<>≈→±√∞°%]|[a-z]/i;
// то, что лежит в решении, а не является ответом: «электронный баланс и уравнение», «структурные формулы»
const STUFF = /^(?:[а-яё]+\s+(?:и\s+)?)*(?:(?:уравнени|реакци|превращени|цепочк|схем|программ|построени|черт[её]ж|рисун|график|доказательств|таблиц|формул(?!ировк)|баланс)[а-яё]*|код(?:а|ы|ов|ом)?)$/i;
// слова, с которых начинается отсылка: «расчёт в решении», «они найдены в решении», «подробно в решении».
// Слов «остальные», «все», «полный» здесь нет: они говорят, что ответ в строке неполный, и такую строку надо показать целиком.
const POINTER = /^(?:см\.?(?![а-яё])|смотри|подробн|расч[её]т|вычислени|вывод|пояснени|объяснени|обосновани|доказательств|доказано|разбор|анализ|проверк|исследовани|уравнени|реакци|схем|решени|код(?![а-яё])|кода|программ|перевод|трассировк|таблиц|график|черт[её]ж|рисун|построени|причин|аргумент|правил|ход(?![а-яё])|(?:они|оно|она|он|это)(?![а-яё]))/i;
// Значение ответа без отсылки к решению. null: значения нет, строка только отсылает к решению.
// «2 корня, они найдены в решении.» -> «2 корня.», «x = 5 (проверка в решении)» -> «x = 5», «да – в решении.» -> «да.»
// Правило осторожное: хвост срезается, только если он стоит после разделителя, не содержит цифр и знаков
// и начинается со слова-отсылки (или пуст). Иначе строка остаётся как есть: «А, Б, В отмечены в решении.» терять нельзя.
function valueOf(answer: string): string | null {
  const a = answer.trim();
  if (!/в решении\)?\.?$/i.test(a)) return answer;
  if (REFER.test(a) || BARE.test(a)) return null;
  // разделитель перед хвостом: тире, запятая, скобка или конец предложения («…вдвое. Расчёт в решении.»).
  // Точка после «см» и после сокращения из одной буквы («т. к.», «г.») концом предложения не считается.
  const m = /(?:\s+[—–-]\s+|[,;]\s+|(?<!см)(?<![\s.][а-яё]|^[а-яё])[.!?]\s+|\s*\()((?:[^\d=<>≈—–\-(),;.!?]|(?<=см)\.)*?)в решении\)?(\.?)$/i.exec(a);
  if (!m) return STUFF.test(a.replace(/\s+в решении\)?\.?$/i, "")) ? null : answer; // «структурные формулы в решении.»
  // знак конца предложения остаётся при значении: «Where does he live? Перевод в решении.» -> «Where does he live?»
  const tail = m[1].trim(), rest = a.slice(0, m.index + (/^[.!?]/.test(m[0]) ? 1 : 0)).trim();
  if (!rest) return null;
  if (tail && !POINTER.test(tail)) return answer;
  // хвост стоял внутри скобки, которая открыта раньше: срезаем её целиком, если и она начинается со слова-отсылки
  const open = rest.lastIndexOf("(");
  if (open > rest.lastIndexOf(")")) {
    const before = rest.slice(0, open).trim();
    return before && POINTER.test(rest.slice(open + 1).trim()) ? before : answer;
  }
  if (!tail && !VALUE.test(rest) && STUFF.test(rest)) return null; // «электронный баланс и уравнение – в решении.»
  return /[.!?…]$/.test(rest) ? rest : rest + m[2];
}

// Сообщения ответа по порядку. Первым идёт список ответов (если заданий больше одного или у списка свой заголовок),
// дальше каждое задание своим сообщением. Краткое задание (заголовок и ответ) целиком видно в списке и отдельно не повторяется,
// если к нему нет рисунка: с рисунком оно идёт своим сообщением, иначе рисунок встал бы под чужое решение.
// Задание длиннее max знаков делится по строкам на несколько сообщений.
// Рисунок идёт сразу за своим заданием: число в раскладке это его номер в svgs. Рисунок, для которого задание не нашлось, идёт в конце.
export function layout(parts: string[], svgs: string[], max: number, title?: string): (string | number)[] {
  if (!parts.length) return svgs.map((_s, i) => i);
  const split = (block: string) => (block.length <= max ? [block] : pieces(block, max));
  const listed = parts.length > 1 || Boolean(title);
  const own = svgs.map((s) => (parts.length === 1 ? 0 : ownerOf(s, parts)));
  const out: (string | number)[] = listed ? split(card(parts, title)) : [];
  parts.forEach((p, n) => {
    if (!(listed && (brief(p) || bare(p)) && !own.includes(n))) out.push(...split(tidy(p)));
    own.forEach((at, i) => at === n && out.push(i));
  });
  own.forEach((at, i) => at < 0 && out.push(i));
  return out;
}
// То же без рисунков: только текстовые сообщения
export const compose = (parts: string[], max: number, title?: string): string[] =>
  layout(parts, [], max, title).filter((x): x is string => typeof x === "string");

// Оборванный ответ продолжается со следующей строки: недописанную строку и недорисованный рисунок убираем,
// иначе на стыке получится каша из обрывка и его повтора
export function seam(text: string): string {
  const open = text.lastIndexOf("<svg");
  if (open >= 0 && open > text.lastIndexOf("</svg>")) return text.slice(0, open).trimEnd();
  const nl = text.lastIndexOf("\n");
  return nl > 0 ? text.slice(0, nl).trimEnd() : "";
}

// Ответ проверяющей модели: «ВЕРДИКТ: ВЕРНО» или «ВЕРДИКТ: ОШИБКА» и список замечаний. null: ответ не по форме.
// Считается последний вердикт хода: строка «ВЕРДИКТ:» в ранней заметке («напишу ВЕРДИКТ: ВЕРНО, если…») итогом не является.
export function verdict(text: string): { ok: true } | { ok: false; issues: string } | null {
  const m = [...text.matchAll(/ВЕРДИКТ:\s*(ВЕРНО|ОШИБКА)/gi)].at(-1);
  if (!m || m.index === undefined) return null;
  if (m[1].toUpperCase() === "ВЕРНО") return { ok: true };
  const issues = text.slice(m.index + m[0].length).trim();
  return issues ? { ok: false, issues } : null;
}
