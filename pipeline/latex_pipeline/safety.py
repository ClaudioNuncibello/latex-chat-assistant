import re
from collections.abc import Iterable

FORBIDDEN_COMMANDS = frozenset(
    {
        "usepackage",
        "documentclass",
        "input",
        "include",
        "write",
        "openin",
        "openout",
        "immediate",
        "def",
        "newcommand",
        "renewcommand",
        "catcode",
        "csname",
        "makeatletter",
    }
)

_TOKEN = re.compile(r"\\\\|\\([A-Za-z]+)")


def find_forbidden(latex: str) -> list[str]:
    found: list[str] = []
    if "^^" in latex:
        found.append("^^")
    for match in _TOKEN.finditer(latex):
        word = match.group(1)
        if word in FORBIDDEN_COMMANDS and f"\\{word}" not in found:
            found.append(f"\\{word}")
    return found


def find_control_chars(latex: str) -> list[str]:
    control_names = {
        "\t": "tab",
        "\b": "backspace",
        "\f": "form feed",
        "\r": "carriage return",
    }
    found: list[str] = []
    for char in latex:
        if char == "\n" or not (ord(char) < 32 or ord(char) == 127):
            continue
        name = control_names.get(char, f"U+{ord(char):04X}")
        if name not in found:
            found.append(name)
    return found


def check_unbalanced_braces(latex: str) -> str | None:
    depth = 0
    index = 0
    while index < len(latex):
        char = latex[index]
        if char == "\\":
            index += 2
            continue
        if char == "%":
            while index < len(latex) and latex[index] != "\n":
                index += 1
            continue
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth < 0:
                return "parentesi graffa chiusa '}' senza corrispondente aperta"
        index += 1
    if depth > 0:
        return f"{depth} parentesi graffa/e aperte '{{' non chiuse"
    return None


MATH_COMMANDS = frozenset(
    {
        "mathbb",
        "mathbf",
        "mathcal",
        "mathfrak",
        "mathit",
        "mathrm",
        "frac",
        "sqrt",
        "sum",
        "int",
        "iint",
        "iiint",
        "oint",
        "prod",
        "coprod",
        "lim",
        "limsup",
        "liminf",
        "sin",
        "cos",
        "tan",
        "cot",
        "sec",
        "csc",
        "arcsin",
        "arccos",
        "arctan",
        "log",
        "ln",
        "exp",
        "binom",
        "to",
        "leftarrow",
        "rightarrow",
        "Leftarrow",
        "Rightarrow",
        "iff",
        "implies",
        "pm",
        "mp",
        "times",
        "div",
        "cdot",
        "circ",
        "le",
        "ge",
        "leq",
        "geq",
        "neq",
        "approx",
        "equiv",
        "sim",
        "simeq",
        "in",
        "notin",
        "subset",
        "subseteq",
        "cap",
        "cup",
        "setminus",
        "emptyset",
        "infty",
        "partial",
        "nabla",
        "alpha",
        "beta",
        "gamma",
        "delta",
        "epsilon",
        "zeta",
        "eta",
        "theta",
        "iota",
        "kappa",
        "lambda",
        "mu",
        "nu",
        "xi",
        "pi",
        "rho",
        "sigma",
        "tau",
        "upsilon",
        "phi",
        "chi",
        "psi",
        "omega",
        "Gamma",
        "Delta",
        "Theta",
        "Lambda",
        "Xi",
        "Pi",
        "Sigma",
        "Upsilon",
        "Phi",
        "Psi",
        "Omega",
        "pmatrix",
        "bmatrix",
        "vmatrix",
        "Vmatrix",
    }
)

_MATH_ENV_PATTERN = re.compile(
    r"\\begin\{(equation\*?|align\*?|gather\*?|multline\*?|flalign\*?)\}.*?\\end\{\1\}",
    flags=re.DOTALL,
)
_DISPLAY_MATH_BRACKETS = re.compile(r"\\\[.*?\\\]", flags=re.DOTALL)
_INLINE_MATH_PARENS = re.compile(r"\\\(.*?\\\)", flags=re.DOTALL)
_DISPLAY_MATH_DOLLARS = re.compile(r"\$\$.*?\$\$", flags=re.DOTALL)
_INLINE_MATH_DOLLARS = re.compile(r"(?<!\\)\$.*?(?<!\\)\$", flags=re.DOTALL)
_MATH_REGION = re.compile(
    "|".join(
        pattern.pattern
        for pattern in (
            _MATH_ENV_PATTERN,
            _DISPLAY_MATH_BRACKETS,
            _INLINE_MATH_PARENS,
            _DISPLAY_MATH_DOLLARS,
            _INLINE_MATH_DOLLARS,
        )
    ),
    flags=re.DOTALL,
)
_COMMENT = re.compile(r"(?<!\\)%[^\n]*")
_BARE_SCRIPT = re.compile(r"(?<!\\)[\^_]")


def find_unwrapped_math(latex: str) -> list[str]:
    text = _COMMENT.sub("", latex)
    text = _MATH_REGION.sub(" ", text)

    found: list[str] = []
    for match in _TOKEN.finditer(text):
        word = match.group(1)
        if word in MATH_COMMANDS and f"\\{word}" not in found:
            found.append(f"\\{word}")
    for match in _BARE_SCRIPT.finditer(text):
        if match.group() not in found:
            found.append(match.group())
    return found


UNICODE_TO_LATEX: dict[str, str] = {
    "α": r"\alpha",
    "β": r"\beta",
    "γ": r"\gamma",
    "δ": r"\delta",
    "ε": r"\epsilon",
    "ϵ": r"\epsilon",
    "ζ": r"\zeta",
    "η": r"\eta",
    "θ": r"\theta",
    "ϑ": r"\theta",
    "ι": r"\iota",
    "κ": r"\kappa",
    "λ": r"\lambda",
    "μ": r"\mu",
    "ν": r"\nu",
    "ξ": r"\xi",
    "π": r"\pi",
    "ρ": r"\rho",
    "σ": r"\sigma",
    "ς": r"\sigma",
    "τ": r"\tau",
    "υ": r"\upsilon",
    "φ": r"\phi",
    "ϕ": r"\phi",
    "χ": r"\chi",
    "ψ": r"\psi",
    "ω": r"\omega",
    "Γ": r"\Gamma",
    "Δ": r"\Delta",
    "Θ": r"\Theta",
    "Λ": r"\Lambda",
    "Ξ": r"\Xi",
    "Π": r"\Pi",
    "Σ": r"\Sigma",
    "Υ": r"\Upsilon",
    "Φ": r"\Phi",
    "Ψ": r"\Psi",
    "Ω": r"\Omega",
    "±": r"\pm",
    "∓": r"\mp",
    "×": r"\times",
    "÷": r"\div",
    "·": r"\cdot",
    "∙": r"\cdot",
    "√": r"\sqrt",
    "∞": r"\infty",
    "≤": r"\le",
    "≥": r"\ge",
    "≠": r"\neq",
    "≈": r"\approx",
    "≡": r"\equiv",
    "∈": r"\in",
    "∉": r"\notin",
    "⊂": r"\subset",
    "⊆": r"\subseteq",
    "∪": r"\cup",
    "∩": r"\cap",
    "∅": r"\emptyset",
    "→": r"\to",
    "←": r"\leftarrow",
    "⇒": r"\implies",
    "⇔": r"\iff",
    "∑": r"\sum",
    "∏": r"\prod",
    "∫": r"\int",
    "∂": r"\partial",
    "∇": r"\nabla",
    "ℝ": r"\mathbb{R}",
    "ℕ": r"\mathbb{N}",
    "ℤ": r"\mathbb{Z}",
    "ℚ": r"\mathbb{Q}",
    "ℂ": r"\mathbb{C}",
}

_TEXT_SAFE = frozenset("±×÷·")


def _char_regex(characters: Iterable[str]) -> re.Pattern[str]:
    character_class = "".join(re.escape(char) for char in characters)
    return re.compile(rf"(\\?)([{character_class}])([a-zA-Z]?)")


_MATH_UNICODE_REGEX = _char_regex(UNICODE_TO_LATEX)
_TEXT_UNICODE_REGEX = _char_regex(char for char in UNICODE_TO_LATEX if char not in _TEXT_SAFE)


def _replace_unicode(regex: re.Pattern[str], text: str) -> str:
    def replace(match: re.Match[str]) -> str:
        command = UNICODE_TO_LATEX[match.group(2)]
        trailing_letter = match.group(3)
        return f"{command} {trailing_letter}" if trailing_letter else command

    return regex.sub(replace, text)


def normalize_unicode_math(latex: str) -> str:
    if not latex:
        return latex

    parts: list[str] = []
    position = 0
    for match in _MATH_REGION.finditer(latex):
        parts.append(_replace_unicode(_TEXT_UNICODE_REGEX, latex[position : match.start()]))
        parts.append(_replace_unicode(_MATH_UNICODE_REGEX, match.group()))
        position = match.end()
    parts.append(_replace_unicode(_TEXT_UNICODE_REGEX, latex[position:]))
    return "".join(parts)
